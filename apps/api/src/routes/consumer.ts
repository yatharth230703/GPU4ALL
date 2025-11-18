import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validator.js';
import { listGPUsSchema, createBookingSchema, getSessionSchema } from '../schemas/consumerSchemas.js';
import * as consumerController from '../controllers/consumerController.js';
import * as bookingController from '../controllers/bookingController.js';

/**
 * Consumer routes
 * All routes require JWT authentication
 */
const router = Router();

/**
 * List available GPUs with filtering and sorting
 * GET /api/v1/consumer/gpus
 * 
 * Requirements: 4.1
 */
router.get(
  '/gpus',
  authenticate,
  validate(listGPUsSchema),
  consumerController.listGPUs
);

/**
 * Create a booking for a GPU
 * POST /api/v1/consumer/book
 * 
 * Requirements: 7.1
 */
router.post(
  '/book',
  authenticate,
  validate(createBookingSchema),
  bookingController.createBooking
);

/**
 * Get booking/session details
 * GET /api/v1/consumer/session/:bookingId
 * 
 * Requirements: 8.1
 */
router.get(
  '/session/:bookingId',
  authenticate,
  validate(getSessionSchema),
  bookingController.getSession
);

export default router;
