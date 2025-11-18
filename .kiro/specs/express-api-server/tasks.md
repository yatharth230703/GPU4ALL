# Implementation Plan

- [x] 1. Set up project configuration and core infrastructure
  - Create environment variable validation module using Zod that validates PORT, SUPABASE_URL, SUPABASE_SERVICE_KEY, ALLOWED_ORIGINS, PAYMENT_WEBHOOK_SECRET, and NODE_ENV
  - Create Supabase client initialization module that exports configured client instance
  - Create TypeScript type definitions for database models (User, Provider, GPU, Booking) matching Supabase schema
  - Create custom error classes (AppError, UnauthorizedError, NotFoundError, ValidationError, ConflictError)
  - _Requirements: 2.1, 2.2, 2.3, 2.4_

- [x] 2. Implement authentication and security middleware
  - [x] 2.1 Create JWT authentication middleware
    - Write middleware function that extracts Bearer token from Authorization header
    - Implement token verification using supabase.auth.getUser()
    - Attach authenticated user object to req.user for downstream handlers
    - Return 401 Unauthorized for missing or invalid tokens
    - _Requirements: 4.7, 5.5, 6.4, 7.6, 8.3_
  
  - [x] 2.2 Create validation middleware factory
    - Write factory function that accepts Zod schema and returns Express middleware
    - Implement validation for req.body, req.query, and req.params
    - Return 400 Bad Request with detailed error messages on validation failure
    - _Requirements: 10.1, 10.2, 10.3_
  
  - [x] 2.3 Configure rate limiting middleware
    - Set up express-rate-limit with 100 requests per 15 minutes per IP
    - Configure to return 429 Too Many Requests with Retry-After header
    - _Requirements: 3.5_
  
  - [x] 2.4 Create global error handler middleware
    - Implement error handler that catches AppError instances and returns appropriate status codes
    - Log unexpected errors and return generic 500 Internal Server Error
    - Include stack traces only in development environment
    - _Requirements: 1.3_

- [x] 3. Create Zod validation schemas for all endpoints
  - Define registerProviderSchema with gpu_model, vram_gb (1-128), tunnel_url (HTTPS), cuda_cores, price_per_hour (>0)
  - Define heartbeatSchema with gpu_id (UUID) and optional metrics object
  - Define listGPUsSchema with optional query params: min_vram, max_price, sort (enum)
  - Define createBookingSchema with gpu_id (UUID) and hours (1-24)
  - Define getSessionSchema with bookingId path parameter (UUID)
  - Define webhookPayloadSchema for payment provider webhook structure
  - _Requirements: 5.2, 6.1, 4.2, 4.3, 7.2, 10.1, 10.2_

- [x] 4. Implement provider service layer
  - [x] 4.1 Create registerProvider method
    - Query providers table to check if provider record exists for user_id
    - Create provider record with status='pending' if not exists
    - Insert GPU record with provided specifications and status='available'
    - Update provider status to 'active'
    - Return created GPU object with provider details
    - _Requirements: 5.1, 5.3, 5.4_
  
  - [x] 4.2 Create updateHeartbeat method
    - Query GPU by id and verify it belongs to user's provider record
    - Throw NotFoundError if GPU not found or unauthorized
    - Update last_heartbeat_at timestamp on provider record
    - Store metrics (gpu_utilization, memory_used_gb) if provided
    - _Requirements: 6.1, 6.2, 6.3, 6.4_

- [x] 5. Implement consumer service layer
  - [x] 5.1 Create listAvailableGPUs method
    - Build Supabase query for GPUs with status='available'
    - Apply min_vram filter using .gte() if provided
    - Apply max_price filter using .lte() if provided
    - Apply sorting: .order('price_per_hour', 'asc'/'desc') or .order('reliability_score', 'desc')
    - Join with providers table to include provider details
    - Return array of GPU objects
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

- [x] 6. Implement booking service layer
  - [x] 6.1 Create createBooking method
    - Query GPU by id and verify status='available'
    - Throw ConflictError if GPU not available or doesn't exist
    - Calculate total amount: hours * gpu.price_per_hour
    - Insert booking record with status='pending', user_id, gpu_id, provider_id, hours, amount
    - Call PaymentService.generatePaymentURL() to create payment intent
    - Return booking object with payment_url
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7_
  
  - [x] 6.2 Create getBooking method
    - Query booking by id
    - Verify booking.user_id matches authenticated user
    - Throw NotFoundError if booking not found or unauthorized
    - Return booking object with all fields including jupyter_url
    - _Requirements: 8.1, 8.2, 8.3, 8.4_
  
  - [x] 6.3 Create updateBookingStatus method
    - Update booking record with new status and optional fields (jupyter_url, start_time, end_time)
    - Database triggers will automatically update GPU status based on booking status changes
    - _Requirements: 9.3, 9.4_

- [x] 7. Implement payment service layer
  - [x] 7.1 Create generatePaymentURL method
    - Create payment intent with Razorpay/Stripe API using booking amount
    - Store payment_id and payment_provider in booking record
    - Return checkout URL for user to complete payment
    - _Requirements: 7.5_
  
  - [x] 7.2 Create verifyWebhookSignature method
    - Compute HMAC-SHA256 signature of webhook payload using PAYMENT_WEBHOOK_SECRET
    - Compare computed signature with signature from webhook headers
    - Return boolean indicating if signature is valid
    - _Requirements: 9.1, 9.2_
  
  - [x] 7.3 Create processPaymentSuccess method
    - Find booking by payment_id from webhook payload
    - Call BookingService.updateBookingStatus() to set status='paid'
    - Log payment success event
    - _Requirements: 9.3_

- [x] 8. Implement route controllers
  - [x] 8.1 Create providerController
    - Implement register handler that calls ProviderService.registerProvider() and returns 201 with GPU object
    - Implement heartbeat handler that calls ProviderService.updateHeartbeat() and returns 200
    - Wrap service calls in try-catch and pass errors to next()
    - _Requirements: 5.1, 5.6, 6.1, 6.5_
  
  - [x] 8.2 Create consumerController
    - Implement listGPUs handler that extracts query params and calls ConsumerService.listAvailableGPUs()
    - Return 200 with { gpus: [...] } response
    - _Requirements: 4.1_
  
  - [x] 8.3 Create bookingController
    - Implement createBooking handler that calls BookingService.createBooking() and returns 201
    - Implement getSession handler that calls BookingService.getBooking() and returns 200
    - _Requirements: 7.1, 7.7, 8.1, 8.4_
  
  - [x] 8.4 Create webhookController
    - Implement handlePayment handler that verifies signature using PaymentService.verifyWebhookSignature()
    - Return 400 if signature invalid
    - Call PaymentService.processPaymentSuccess() if valid
    - Return 200 on success
    - _Requirements: 9.1, 9.2, 9.5_

- [x] 9. Create route definitions and wire up middleware
  - [x] 9.1 Create health route
    - Define GET /health endpoint that returns { status: 'ok', timestamp: ISO string }
    - No authentication required
    - _Requirements: 1.2_
  
  - [x] 9.2 Create provider routes
    - Define POST /api/v1/provider/register with authenticate, validate(registerProviderSchema), providerController.register
    - Define POST /api/v1/provider/heartbeat with authenticate, validate(heartbeatSchema), providerController.heartbeat
    - _Requirements: 5.1, 6.1_
  
  - [x] 9.3 Create consumer routes
    - Define GET /api/v1/consumer/gpus with authenticate, validate(listGPUsSchema), consumerController.listGPUs
    - Define POST /api/v1/consumer/book with authenticate, validate(createBookingSchema), bookingController.createBooking
    - Define GET /api/v1/consumer/session/:bookingId with authenticate, validate(getSessionSchema), bookingController.getSession
    - _Requirements: 4.1, 7.1, 8.1_
  
  - [x] 9.4 Create webhook routes
    - Define POST /api/v1/webhook/payment with webhookController.handlePayment (no authenticate middleware)
    - _Requirements: 9.1_

- [x] 10. Create main server entry point
  - Initialize Express app
  - Apply helmet() middleware for security headers
  - Apply cors() middleware with allowedOrigins from config
  - Apply rateLimiter middleware
  - Apply express.json() with 1mb limit
  - Register all route handlers: /health, /api/v1/provider/*, /api/v1/consumer/*, /api/v1/webhook/*
  - Apply global error handler middleware last
  - Start server on configured PORT
  - Implement graceful shutdown handler for SIGTERM
  - Log startup message with port number
  - _Requirements: 1.1, 1.2, 1.4, 3.1, 3.2, 3.3, 3.4, 3.5, 10.4_

- [x] 11. Create .env.example file
  - Document all required environment variables with example values
  - Include comments explaining each variable's purpose
  - _Requirements: 1.4, 2.2_

- [x] 12. Update package.json scripts
  - Add "dev" script: "tsx watch src/index.ts" for development with hot reload
  - Add "build" script: "tsc" to compile TypeScript
  - Add "start" script: "node dist/index.js" for production
  - _Requirements: 1.1_
