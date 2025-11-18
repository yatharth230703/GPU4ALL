import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validator.js';
import { registerProviderSchema, heartbeatSchema } from '../schemas/providerSchemas.js';
import * as providerController from '../controllers/providerController.js';

/**
 * Provider routes
 * All routes require JWT authentication
 */
const router = Router();

/**
 * Register provider and GPU
 * POST /api/v1/provider/register
 * 
 * Requirements: 5.1
 */
router.post(
  '/register',
  authenticate,
  validate(registerProviderSchema),
  providerController.register
);

/**
 * Update provider heartbeat
 * POST /api/v1/provider/heartbeat
 * 
 * Requirements: 6.1
 */
router.post(
  '/heartbeat',
  authenticate,
  validate(heartbeatSchema),
  providerController.heartbeat
);

export default router;
