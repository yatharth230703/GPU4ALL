import rateLimit from 'express-rate-limit';

/**
 * Rate limiting middleware configuration
 * Limits requests to 100 per 15 minutes per IP address
 * Returns 429 Too Many Requests with Retry-After header when limit exceeded
 */
export const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes in milliseconds
  max: 100, // Maximum 100 requests per window per IP
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  message: {
    error: 'Too many requests from this IP, please try again later'
  },
  // Handler for when rate limit is exceeded
  handler: (req, res) => {
    res.status(429).json({
      error: 'Too many requests from this IP, please try again later'
    });
  }
});
