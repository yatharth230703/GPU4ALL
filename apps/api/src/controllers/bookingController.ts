import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { bookingService } from '../services/bookingService.js';
import type { CreateBookingInput, GetSessionParams } from '../schemas/consumerSchemas.js';

/**
 * Booking Controller
 * Handles booking-related HTTP requests
 */

/**
 * Create a new booking for a GPU
 * POST /api/v1/consumer/book
 * 
 * @param req - Authenticated request with validated body
 * @param res - Express response
 * @param next - Express next function for error handling
 * 
 * Requirements: 7.1, 7.7
 */
export async function createBooking(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user.id;
    const data = req.body as CreateBookingInput;

    // Call BookingService.createBooking()
    const booking = await bookingService.createBooking(userId, data);

    // Return 201 with booking object including payment_url
    res.status(201).json(booking);
  } catch (error) {
    // Pass errors to error handler middleware
    next(error);
  }
}

/**
 * Get booking/session details
 * GET /api/v1/consumer/session/:bookingId
 * 
 * @param req - Authenticated request with validated params
 * @param res - Express response
 * @param next - Express next function for error handling
 * 
 * Requirements: 8.1, 8.4
 */
export async function getSession(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user.id;
    const { bookingId } = req.params as GetSessionParams;

    // Call BookingService.getBooking()
    const booking = await bookingService.getBooking(userId, bookingId);

    // Return 200 with booking details
    res.status(200).json(booking);
  } catch (error) {
    // Pass errors to error handler middleware
    next(error);
  }
}
