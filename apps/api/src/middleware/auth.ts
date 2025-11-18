import { Request, Response, NextFunction } from 'express';
import { supabase } from '../config/supabase.js';
import { UnauthorizedError } from '../utils/errors.js';

/**
 * Extended Express Request interface with authenticated user
 */
export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role?: string;
  };
}

/**
 * JWT authentication middleware
 * Extracts Bearer token from Authorization header and verifies it with Supabase
 * Attaches authenticated user object to req.user for downstream handlers
 * 
 * @throws UnauthorizedError if token is missing or invalid
 */
export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Extract Bearer token from Authorization header
    const authHeader = req.headers.authorization;
    
    if (!authHeader) {
      throw new UnauthorizedError('Authorization header is required');
    }

    if (!authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('Authorization header must use Bearer scheme');
    }

    const token = authHeader.replace('Bearer ', '').trim();

    if (!token) {
      throw new UnauthorizedError('Token is required');
    }

    // Verify token with Supabase
    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      throw new UnauthorizedError('Invalid or expired token');
    }

    // Attach authenticated user to request object
    (req as AuthenticatedRequest).user = {
      id: user.id,
      email: user.email || '',
      role: user.user_metadata?.role
    };

    next();
  } catch (error) {
    // Pass error to error handler middleware
    next(error);
  }
}
