import { Response, NextFunction } from 'express';
import { AuthenticatedRequest } from '../middleware/auth.js';
import { providerService } from '../services/providerService.js';
import type { RegisterProviderInput } from '../schemas/providerSchemas.js';

/**
 * Provider Controller
 * Handles provider-related HTTP requests
 */

/**
 * Register a provider and their GPU
 * POST /api/v1/provider/register
 * 
 * @param req - Authenticated request with validated body
 * @param res - Express response
 * @param next - Express next function for error handling
 * 
 * Requirements: 5.1, 5.6
 */
export async function register(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user.id;
    const data = req.body as RegisterProviderInput;

    // Call ProviderService.registerProvider()
    const gpu = await providerService.registerProvider(userId, data);

    // Return 201 with GPU object
    res.status(201).json(gpu);
  } catch (error) {
    // Pass errors to error handler middleware
    next(error);
  }
}

/**
 * Update provider heartbeat
 * POST /api/v1/provider/heartbeat
 * 
 * @param req - Authenticated request with validated body
 * @param res - Express response
 * @param next - Express next function for error handling
 * 
 * Requirements: 6.1, 6.5
 */
export async function heartbeat(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const userId = req.user.id;
    const { gpu_id, metrics } = req.body;

    // Call ProviderService.updateHeartbeat()
    await providerService.updateHeartbeat(userId, gpu_id, metrics);

    // Return 200 on success
    res.status(200).json({ message: 'Heartbeat updated successfully' });
  } catch (error) {
    // Pass errors to error handler middleware
    next(error);
  }
}
