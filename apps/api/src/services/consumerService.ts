import { supabase } from '../config/supabase.js';
import type { GPU, Provider } from '../types/database.js';

/**
 * GPU filters for listing available GPUs
 */
export interface GPUFilters {
  min_vram?: number;
  max_price?: number;
  sort?: 'price_asc' | 'price_desc' | 'reliability';
}

/**
 * GPU with provider details
 */
export interface GPUWithProvider extends GPU {
  provider: Provider;
}

/**
 * Consumer Service
 * Handles consumer operations like listing available GPUs
 */
export class ConsumerService {
  /**
   * List available GPUs with optional filtering and sorting
   * 
   * @param filters - Optional filters for min_vram, max_price, and sort order
   * @returns Array of GPU objects with provider details
   * 
   * Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6
   */
  async listAvailableGPUs(filters: GPUFilters = {}): Promise<GPUWithProvider[]> {
    // Build Supabase query for GPUs with status='available'
    let query = supabase
      .from('gpus')
      .select('*, provider:providers(*)')
      .eq('status', 'available');

    // Apply min_vram filter using .gte() if provided
    if (filters.min_vram !== undefined) {
      query = query.gte('vram_gb', filters.min_vram);
    }

    // Apply max_price filter using .lte() if provided
    if (filters.max_price !== undefined) {
      query = query.lte('price_per_hour', filters.max_price);
    }

    // Apply sorting based on sort parameter
    if (filters.sort === 'price_asc') {
      query = query.order('price_per_hour', { ascending: true });
    } else if (filters.sort === 'price_desc') {
      query = query.order('price_per_hour', { ascending: false });
    } else if (filters.sort === 'reliability') {
      query = query.order('reliability_score', { ascending: false });
    }

    // Execute query
    const { data: gpus, error } = await query;

    if (error) {
      throw new Error(`Failed to list GPUs: ${error.message}`);
    }

    // Return array of GPU objects with provider details
    return (gpus || []) as GPUWithProvider[];
  }
}

// Export singleton instance
export const consumerService = new ConsumerService();
