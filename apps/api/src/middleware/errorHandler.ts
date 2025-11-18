import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/errors.js';
import { config } from '../config/env.js';

/**
 * Global error handler middleware
 * Catches all errors thrown in the application and returns appropriate responses
 * 
 * Must be registered as the last middleware in the Express app
 * 
 * @param err - Error object
 * @param req - Express request
 * @param res - Express response
 * @param next - Express next function (required for error handler signature)
 */
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  // Handle operational errors (AppError instances)
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      // Include stack trace only in development environment
      ...(config.NODE_ENV === 'development' && { stack: err.stack })
    });
    return;
  }

  // Handle unexpected errors
  console.error('❌ Unexpected error:', err);
  
  res.status(500).json({
    error: 'Internal server error',
    // Include stack trace only in development environment
    ...(config.NODE_ENV === 'development' && { 
      message: err.message,
      stack: err.stack 
    })
  });
}
