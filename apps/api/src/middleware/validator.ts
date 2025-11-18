import { Request, Response, NextFunction } from 'express';
import { z, ZodError, ZodSchema } from 'zod';
import { ValidationError } from '../utils/errors.js';

/**
 * Schema structure for validating different parts of the request
 */
interface RequestSchema {
  body?: ZodSchema;
  query?: ZodSchema;
  params?: ZodSchema;
}

/**
 * Validation middleware factory
 * Creates Express middleware that validates request data against Zod schemas
 * 
 * @param schema - Object containing Zod schemas for body, query, and/or params
 * @returns Express middleware function
 * 
 * @example
 * const schema = {
 *   body: z.object({ name: z.string() }),
 *   query: z.object({ page: z.string().transform(Number) })
 * };
 * router.post('/users', validate(schema), handler);
 */
export function validate(schema: RequestSchema) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Validate request body if schema provided
      if (schema.body) {
        req.body = await schema.body.parseAsync(req.body);
      }

      // Validate query parameters if schema provided
      if (schema.query) {
        req.query = await schema.query.parseAsync(req.query);
      }

      // Validate route parameters if schema provided
      if (schema.params) {
        req.params = await schema.params.parseAsync(req.params);
      }

      next();
    } catch (error) {
      if (error instanceof ZodError) {
        // Format Zod validation errors into readable message
        const errorMessages = error.errors.map((err) => {
          const path = err.path.join('.');
          return `${path}: ${err.message}`;
        });

        next(new ValidationError(
          `Validation failed: ${errorMessages.join(', ')}`
        ));
      } else {
        next(error);
      }
    }
  };
}
