import crypto from 'crypto';
import { supabase } from '../config/supabase.js';
import { config } from '../config/env.js';
import { NotFoundError } from '../utils/errors.js';
import { bookingService } from './bookingService.js';
import type { Booking } from '../types/database.js';

/**
 * Payment webhook payload structure
 */
export interface PaymentWebhookPayload {
  payment_id: string;
  booking_id?: string;
  status: string;
  amount?: number;
  [key: string]: any;
}

/**
 * Payment Service
 * Handles payment URL generation, webhook signature verification, and payment processing
 */
export class PaymentService {
  /**
   * Generate payment URL for a booking
   * Creates payment intent with Razorpay/Stripe API and returns checkout URL
   * 
   * @param booking - Booking object containing amount and booking details
   * @returns Checkout URL for user to complete payment
   * 
   * Requirements: 7.5
   */
  async generatePaymentURL(booking: Booking): Promise<string> {
    // In a real implementation, this would call Razorpay/Stripe API
    // For now, we'll create a mock payment intent and store the payment_id
    
    // Generate a unique payment_id (in production, this comes from payment provider)
    const payment_id = `pay_${crypto.randomBytes(16).toString('hex')}`;
    const payment_provider = 'razorpay'; // or 'stripe'
    
    // Store payment_id and payment_provider in booking record
    const { error: updateError } = await supabase
      .from('bookings')
      .update({
        payment_id: payment_id,
        payment_provider: payment_provider
      })
      .eq('id', booking.id);
    
    if (updateError) {
      throw new Error(`Failed to update booking with payment details: ${updateError.message}`);
    }
    
    // Return checkout URL for user to complete payment
    // In production, this would be the actual Razorpay/Stripe checkout URL
    const checkout_url = `https://payment.gpu4all.dev/checkout/${booking.id}?payment_id=${payment_id}`;
    
    return checkout_url;
  }

  /**
   * Verify webhook signature using HMAC-SHA256
   * Ensures webhook requests are authentic and from the payment provider
   * 
   * @param payload - Raw webhook payload string
   * @param signature - Signature from webhook headers
   * @returns Boolean indicating if signature is valid
   * 
   * Requirements: 9.1, 9.2
   */
  verifyWebhookSignature(payload: string, signature: string): boolean {
    // Compute HMAC-SHA256 signature of webhook payload using PAYMENT_WEBHOOK_SECRET
    const computedSignature = crypto
      .createHmac('sha256', config.PAYMENT_WEBHOOK_SECRET)
      .update(payload)
      .digest('hex');
    
    // Compare computed signature with signature from webhook headers
    // Use timingSafeEqual to prevent timing attacks
    try {
      const signatureBuffer = Buffer.from(signature, 'hex');
      const computedBuffer = Buffer.from(computedSignature, 'hex');
      
      // Ensure both buffers are the same length
      if (signatureBuffer.length !== computedBuffer.length) {
        return false;
      }
      
      return crypto.timingSafeEqual(signatureBuffer, computedBuffer);
    } catch (error) {
      // If signature is not valid hex or comparison fails, return false
      return false;
    }
  }

  /**
   * Process successful payment from webhook
   * Updates booking status to 'paid' and logs the event
   * 
   * @param paymentId - Payment ID from webhook payload
   * 
   * Requirements: 9.3
   */
  async processPaymentSuccess(paymentId: string): Promise<void> {
    // Find booking by payment_id from webhook payload
    const { data: booking, error: bookingError } = await supabase
      .from('bookings')
      .select('*')
      .eq('payment_id', paymentId)
      .single();
    
    if (bookingError || !booking) {
      throw new NotFoundError(`Booking not found for payment_id: ${paymentId}`);
    }
    
    // Call BookingService.updateBookingStatus() to set status='paid'
    await bookingService.updateBookingStatus(booking.id, 'paid');
    
    // Log payment success event
    console.log(`Payment success: booking_id=${booking.id}, payment_id=${paymentId}, amount=${booking.amount}`);
  }
}

// Export singleton instance
export const paymentService = new PaymentService();
