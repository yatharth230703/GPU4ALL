import { z } from 'zod';

/**
 * Schema for payment webhook payload
 * POST /api/v1/webhook/payment
 * 
 * This schema supports common payment provider webhook structures
 * (Razorpay, Stripe, etc.)
 */
export const webhookPayloadSchema = z.object({
  body: z.object({
    event: z.string(),
    payment_id: z.string(),
    booking_id: z.string().uuid('Invalid booking ID format').optional(),
    amount: z.number().positive().optional(),
    currency: z.string().optional(),
    status: z.enum(['success', 'failed', 'pending']),
    timestamp: z.number().int().positive().optional(),
    metadata: z.record(z.any()).optional()
  })
});

export type WebhookPayload = z.infer<typeof webhookPayloadSchema>['body'];
