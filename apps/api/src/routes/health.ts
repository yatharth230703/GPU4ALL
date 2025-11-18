import { Router, Request, Response } from 'express';

/**
 * Health check routes
 * No authentication required
 */
const router = Router();

/**
 * Health check endpoint
 * GET /health
 * 
 * Returns server operational status
 * Requirements: 1.2
 */
router.get('/', (req: Request, res: Response) => {
  res.status(200).json({
    status: 'ok',
    timestamp: new Date().toISOString()
  });
});

export default router;
