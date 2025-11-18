import { Router } from 'express';
import * as webhookController from '../controllers/webhookController.js';

/**
 * Webhook routes
 * No authentication middleware - uses signature verification instead
 */
const router = Router();

/**
 * Handle payment webhook from payment provider
 * POST /api/v1/webhook/payment
 * 
 * Note: This endpoint does NOT use JWT authentication.
 * Instead, it verifies the webhook signature from the payment provider.
 * 
 * Requirements: 9.1
 */
router.post(
  '/payment',
  webhookController.handlePayment
);

export default router;
