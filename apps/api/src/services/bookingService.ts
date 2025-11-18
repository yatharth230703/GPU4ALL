import { supabase } from '../config/supabase.js';
import { NotFoundError, ConflictError } from '../utils/errors.js';
import type { Booking, BookingStatus } from '../types/database.js';

/**
 * Input type for creating a booking
 */
export interface CreateBookingInput {
  gpu_id: string;
  hours: number;
}

/**
 * Booking with payment URL
 */
export interface BookingWithPaymentURL extends Booking {
  payment_url: string;
}

/**
 * Optional fields for updating booking status
 */
export interface BookingStatusUpdate {
  jupyter_url?: string;
  start_time?: string;
  end_time?: string;
  payment_id?: string;
  payment_provider?: string;
}

/**
 * Payment Service Interface
 */
interface IPaymentService {
  generatePaymentURL(booking: Booking): Promise<string>;
}

/**
 * Booking Service
 * Handles booking creation, retrieval, and status updates
 */
export class BookingService {
  private paymentService?: IPaymentService;

  /**
   * Set the payment service (injected after both services are initialized)
   */
  setPaymentService(service: IPaymentService): void {
    this.paymentService = service;
  }

  /**
   * Create a new booking for a GPU
   * Verifies GPU availability, calculates amount, creates booking, and generates payment URL
   * 
   * @param userId - Authenticated user ID
   * @param data - Booking creation data (gpu_id, hours)
   * @returns Created booking object with payment_url
   * @throws ConflictError if GPU not available or doesn't exist
   * 
   * Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7
   */
  async createBooking(
    userId: string,
    data: CreateBookingInput
  ): Promise<BookingWithPaymentURL> {
    // Query GPU by id and verify status='available'
    const { data: gpu, error: gpuError } = await supabase
      .from('gpus')
      .select('id, provider_id, status, price_per_hour')
      .eq('id', data.gpu_id)
      .single();

    // Throw ConflictError if GPU not available or doesn't exist
    if (gpuError || !gpu) {
      throw new ConflictError('GPU not found');
    }

    if (gpu.status !== 'available') {
      throw new ConflictError('GPU is not available for booking');
    }

    // Calculate total amount: hours * gpu.price_per_hour
    const amount = data.hours * gpu.price_per_hour;

    // Insert booking record with status='pending'
    const { data: booking, error: bookingError } = await supabase
      .from('bookings')
      .insert({
        user_id: userId,
        gpu_id: data.gpu_id,
        provider_id: gpu.provider_id,
        hours: data.hours,
        amount: amount,
        status: 'pending'
      })
      .select()
      .single();

    if (bookingError || !booking) {
      throw new Error(`Failed to create booking: ${bookingError?.message}`);
    }

    // Call PaymentService.generatePaymentURL() to create payment intent
    if (!this.paymentService) {
      throw new Error('PaymentService not initialized');
    }
    const payment_url = await this.paymentService.generatePaymentURL(booking);

    // Return booking object with payment_url
    return {
      ...booking,
      payment_url
    };
  }

  /**
   * Get booking details by ID
   * Verifies the booking belongs to the authenticated user
   * 
   * @param userId - Authenticated user ID
   * @param bookingId - Booking ID to retrieve
   * @returns Booking object with all fields including jupyter_url
   * @throws NotFoundError if booking not found or unauthorized
   * 
   * Requirements: 8.1, 8.2, 8.3, 8.4
   */
  async getBooking(userId: string, bookingId: string): Promise<Booking> {
    // Query booking by id
    const { data: booking, error: bookingError } = await supabase
      .from('bookings')
      .select('*')
      .eq('id', bookingId)
      .single();

    // Throw NotFoundError if booking not found
    if (bookingError || !booking) {
      throw new NotFoundError('Booking not found');
    }

    // Verify booking.user_id matches authenticated user
    if (booking.user_id !== userId) {
      throw new NotFoundError('Booking not found');
    }

    // Return booking object with all fields including jupyter_url
    return booking;
  }

  /**
   * Update booking status and optional fields
   * Database triggers will automatically update GPU status based on booking status changes
   * 
   * @param bookingId - Booking ID to update
   * @param status - New booking status
   * @param updates - Optional fields to update (jupyter_url, start_time, end_time, etc.)
   * 
   * Requirements: 9.3, 9.4
   */
  async updateBookingStatus(
    bookingId: string,
    status: BookingStatus,
    updates?: BookingStatusUpdate
  ): Promise<void> {
    // Update booking record with new status and optional fields
    const updateData: any = {
      status,
      ...updates
    };

    const { error: updateError } = await supabase
      .from('bookings')
      .update(updateData)
      .eq('id', bookingId);

    if (updateError) {
      throw new Error(`Failed to update booking status: ${updateError.message}`);
    }

    // Database triggers will automatically update GPU status based on booking status changes
    // No additional action needed here
  }
}

// Export singleton instance
export const bookingService = new BookingService();
