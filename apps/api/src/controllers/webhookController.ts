import { Request, Response, NextFunction } from 'express';
import { paymentService } from '../services/paymentService.js';
import { ValidationError } from '../utils/errors.js';
import type { WebhookPayload } from '../schemas/webhookSchemas.js';

/**
 * Webhook Controller
 * Handles webhook-related HTTP requests from payment providers
 */

/**
 * Handle payment webhook from payment provider
 * POST /api/v1/webhook/payment
 * 
 * @param req - Express request with webhook payload
 * @param res - Express response
 * @param next - Express next function for error handling
 * 
 * Requirements: 9.1, 9.2, 9.5
 */
export async function handlePayment(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Get raw body for signature verification
    // Note: Express should be configured with express.raw() for webhook routes
    // or we need to access the raw body from req
    const rawBody = JSON.stringify(req.body);
    
    // Get signature from headers (common header names for different providers)
    const signature = 
      req.headers['x-razorpay-signature'] as string ||
      req.headers['stripe-signature'] as string ||
      req.headers['x-webhook-signature'] as string ||
      '';

    // Verify webhook signature using PaymentService.verifyWebhookSignature()
    const isValid = paymentService.verifyWebhookSignature(rawBody, signature);

    // Return 400 if signature invalid
    if (!isValid) {
      throw new ValidationError('Invalid webhook signature');
    }

    // Extract payment data from webhook payload
    const payload = req.body as WebhookPayload;

    // Only process successful payments
    if (payload.status === 'success') {
      // Call PaymentService.processPaymentSuccess() if valid
      await paymentService.processPaymentSuccess(payload.payment_id);
    }

    // Return 200 on success
    res.status(200).json({ received: true });
  } catch (error) {
    // Pass errors to error handler middleware
    next(error);
  }
}
