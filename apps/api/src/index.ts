import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config/env.js';
import { rateLimiter } from './middleware/rateLimiter.js';
import { errorHandler } from './middleware/errorHandler.js';
import healthRouter from './routes/health.js';
import providerRouter from './routes/provider.js';
import consumerRouter from './routes/consumer.js';
import webhookRouter from './routes/webhook.js';

/**
 * Express API Server for GPU4ALL
 * 
 * Main entry point that initializes the Express application,
 * configures middleware, registers routes, and starts the server.
 * 
 * Requirements: 1.1, 1.2, 1.4, 3.1, 3.2, 3.3, 3.4, 3.5, 10.4
 */

// Initialize Express app
const app = express();

// Security middleware - Apply helmet for secure HTTP headers
app.use(helmet());

// CORS middleware - Configure allowed origins
app.use(cors({
  origin: config.ALLOWED_ORIGINS,
  credentials: true
}));

// Rate limiting middleware - Prevent DoS attacks
app.use(rateLimiter);

// Body parser middleware - Parse JSON with 1MB limit
app.use(express.json({ limit: '1mb' }));

// Register route handlers
app.use('/health', healthRouter);
app.use('/api/v1/provider', providerRouter);
app.use('/api/v1/consumer', consumerRouter);
app.use('/api/v1/webhook', webhookRouter);

// Global error handler - Must be registered last
app.use(errorHandler);

// Start server
const server = app.listen(config.PORT, () => {
  console.log(`🚀 GPU4ALL API Server running on port ${config.PORT}`);
  console.log(`📝 Environment: ${config.NODE_ENV}`);
  console.log(`🔒 CORS origins: ${config.ALLOWED_ORIGINS.join(', ')}`);
});

// Graceful shutdown handler
process.on('SIGTERM', () => {
  console.log('⚠️  SIGTERM signal received: closing HTTP server');
  server.close(() => {
    console.log('✅ HTTP server closed');
    process.exit(0);
  });
});

// Handle uncaught errors
process.on('uncaughtException', (error) => {
  console.error('❌ Uncaught Exception:', error);
  process.exit(1);
});

process.on('unhandledRejection', (reason, promise) => {
  console.error('❌ Unhandled Rejection at:', promise, 'reason:', reason);
  process.exit(1);
});
