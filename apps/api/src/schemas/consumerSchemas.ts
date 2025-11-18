import { z } from 'zod';

/**
 * Schema for listing available GPUs endpoint
 * GET /api/v1/consumer/gpus
 */
export const listGPUsSchema = z.object({
  query: z.object({
    min_vram: z.coerce.number().int().min(1).optional(),
    max_price: z.coerce.number().positive().optional(),
    sort: z.enum(['price_asc', 'price_desc', 'reliability']).optional()
  }).optional()
});

/**
 * Schema for creating a booking endpoint
 * POST /api/v1/consumer/book
 */
export const createBookingSchema = z.object({
  body: z.object({
    gpu_id: z.string().uuid('Invalid GPU ID format'),
    hours: z.number().int().min(1, 'Booking must be at least 1 hour').max(24, 'Booking cannot exceed 24 hours')
  })
});

/**
 * Schema for getting session details endpoint
 * GET /api/v1/consumer/session/:bookingId
 */
export const getSessionSchema = z.object({
  params: z.object({
    bookingId: z.string().uuid('Invalid booking ID format')
  })
});

export type ListGPUsQuery = z.infer<typeof listGPUsSchema>['query'];
export type CreateBookingInput = z.infer<typeof createBookingSchema>['body'];
export type GetSessionParams = z.infer<typeof getSessionSchema>['params'];
