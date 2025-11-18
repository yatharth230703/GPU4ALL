import { z } from 'zod';

/**
 * Schema for provider registration endpoint
 * POST /api/v1/provider/register
 */
export const registerProviderSchema = z.object({
  body: z.object({
    gpu_model: z.string().min(1, 'GPU model is required'),
    vram_gb: z.number().int().min(1, 'VRAM must be at least 1GB').max(128, 'VRAM cannot exceed 128GB'),
    tunnel_url: z.string().url('Invalid URL format').startsWith('https://', 'Tunnel URL must use HTTPS'),
    cuda_cores: z.number().int().positive('CUDA cores must be positive').optional(),
    price_per_hour: z.number().positive('Price per hour must be greater than 0')
  })
});

/**
 * Schema for provider heartbeat endpoint
 * POST /api/v1/provider/heartbeat
 */
export const heartbeatSchema = z.object({
  body: z.object({
    gpu_id: z.string().uuid('Invalid GPU ID format'),
    metrics: z.object({
      gpu_utilization: z.number().min(0).max(100).optional(),
      memory_used_gb: z.number().min(0).optional()
    }).optional()
  })
});

export type RegisterProviderInput = z.infer<typeof registerProviderSchema>['body'];
export type HeartbeatInput = z.infer<typeof heartbeatSchema>['body'];
