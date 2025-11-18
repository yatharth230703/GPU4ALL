import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { consumerService } from '../services/consumerService.js';
import type { ListGPUsQuery } from '../schemas/consumerSchemas.js';

/**
 * Consumer Controller
 * Handles consumer-related HTTP requests
 */

/**
 * List available GPUs with optional filtering and sorting
 * GET /api/v1/consumer/gpus
 * 
 * @param req - Authenticated request with validated query params
 * @param res - Express response
 * @param next - Express next function for error handling
 * 
 * Requirements: 4.1
 */
export async function listGPUs(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Extract query params
    const filters = (req.query || {}) as ListGPUsQuery;

    // Call ConsumerService.listAvailableGPUs()
    const gpus = await consumerService.listAvailableGPUs(filters);

    // Return 200 with { gpus: [...] } response
    res.status(200).json({ gpus });
  } catch (error) {
    // Pass errors to error handler middleware
    next(error);
  }
}
