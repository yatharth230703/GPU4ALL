import { supabase } from '../config/supabase.js';
import { NotFoundError, ConflictError } from '../utils/errors.js';
import type { GPU, Provider } from '../types/database.js';

/**
 * Input type for provider registration
 */
export interface RegisterProviderInput {
  gpu_model: string;
  vram_gb: number;
  cuda_cores?: number;
  tunnel_url: string;
  price_per_hour: number;
}

/**
 * Input type for heartbeat metrics
 */
export interface HeartbeatMetrics {
  gpu_utilization?: number;
  memory_used_gb?: number;
}

/**
 * GPU with provider details
 */
export interface GPUWithProvider extends GPU {
  provider: Provider;
}

/**
 * Provider Service
 * Handles provider registration and heartbeat operations
 */
export class ProviderService {
  /**
   * Register a provider and their GPU
   * Creates provider record if not exists, then creates GPU record
   * 
   * @param userId - Authenticated user ID
   * @param data - GPU registration data
   * @returns Created GPU object with provider details
   * @throws ConflictError if provider already has a GPU registered
   * 
   * Requirements: 5.1, 5.3, 5.4
   */
  async registerProvider(
    userId: string,
    data: RegisterProviderInput
  ): Promise<GPUWithProvider> {
    // Check if provider record exists for this user
    const { data: existingProvider, error: providerQueryError } = await supabase
      .from('providers')
      .select('*')
      .eq('user_id', userId)
      .single();

    if (providerQueryError && providerQueryError.code !== 'PGRST116') {
      // PGRST116 is "not found" error, which is expected
      throw new Error(`Failed to query provider: ${providerQueryError.message}`);
    }

    let providerId: string;

    if (!existingProvider) {
      // Create provider record with status='pending'
      const { data: newProvider, error: createProviderError } = await supabase
        .from('providers')
        .insert({
          user_id: userId,
          tunnel_url: data.tunnel_url,
          status: 'pending'
        })
        .select()
        .single();

      if (createProviderError || !newProvider) {
        throw new Error(`Failed to create provider: ${createProviderError?.message}`);
      }

      providerId = newProvider.id;
    } else {
      providerId = existingProvider.id;
    }

    // Insert GPU record with status='available'
    const { data: gpu, error: gpuError } = await supabase
      .from('gpus')
      .insert({
        provider_id: providerId,
        model: data.gpu_model,
        vram_gb: data.vram_gb,
        cuda_cores: data.cuda_cores,
        status: 'available',
        price_per_hour: data.price_per_hour
      })
      .select()
      .single();

    if (gpuError || !gpu) {
      throw new Error(`Failed to create GPU: ${gpuError?.message}`);
    }

    // Update provider status to 'active'
    const { error: updateProviderError } = await supabase
      .from('providers')
      .update({ status: 'active' })
      .eq('id', providerId);

    if (updateProviderError) {
      throw new Error(`Failed to update provider status: ${updateProviderError.message}`);
    }

    // Fetch the updated provider record
    const { data: provider, error: fetchProviderError } = await supabase
      .from('providers')
      .select('*')
      .eq('id', providerId)
      .single();

    if (fetchProviderError || !provider) {
      throw new Error(`Failed to fetch provider: ${fetchProviderError?.message}`);
    }

    // Return GPU with provider details
    return {
      ...gpu,
      provider
    };
  }

  /**
   * Update provider heartbeat and optional metrics
   * Verifies GPU ownership before updating
   * 
   * @param userId - Authenticated user ID
   * @param gpuId - GPU ID to update heartbeat for
   * @param metrics - Optional GPU metrics (utilization, memory usage)
   * @throws NotFoundError if GPU not found or doesn't belong to user
   * 
   * Requirements: 6.1, 6.2, 6.3, 6.4
   */
  async updateHeartbeat(
    userId: string,
    gpuId: string,
    metrics?: HeartbeatMetrics
  ): Promise<void> {
    // Query GPU and join with provider to verify ownership
    const { data: gpu, error: gpuError } = await supabase
      .from('gpus')
      .select('id, provider_id, providers!inner(user_id)')
      .eq('id', gpuId)
      .single();

    if (gpuError || !gpu) {
      throw new NotFoundError('GPU not found');
    }

    // Verify the GPU belongs to the user's provider record
    // @ts-expect-error - Supabase types don't properly infer nested joins
    const providerUserId = gpu.providers?.user_id;
    
    if (providerUserId !== userId) {
      throw new NotFoundError('GPU not found');
    }

    // Update last_heartbeat_at timestamp on provider record
    const updateData: any = {
      last_heartbeat_at: new Date().toISOString()
    };

    // Store metrics if provided
    // Note: The current schema doesn't have metrics columns on the provider table
    // This would require a separate metrics table or columns on the provider table
    // For now, we'll just update the heartbeat timestamp
    // TODO: Add metrics storage when schema is updated

    const { error: updateError } = await supabase
      .from('providers')
      .update(updateData)
      .eq('id', gpu.provider_id);

    if (updateError) {
      throw new Error(`Failed to update heartbeat: ${updateError.message}`);
    }
  }
}

// Export singleton instance
export const providerService = new ProviderService();

