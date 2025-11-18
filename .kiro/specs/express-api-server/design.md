# Design Document: Express API Server

## Overview

The Express API Server is a RESTful backend service built with Node.js and Express.js that powers the GPU4ALL P2P marketplace. It provides secure, authenticated endpoints for GPU provider registration, consumer discovery and booking, payment webhook processing, and session management. The server integrates with Supabase for PostgreSQL database operations and JWT authentication, implements comprehensive security middleware, and follows a layered architecture pattern.

### Key Design Principles

- **Security First**: All endpoints require JWT authentication except webhooks (which use signature verification)
- **Input Validation**: Zod schemas validate all request data before processing
- **Separation of Concerns**: Clear separation between routes, controllers, services, and data access layers
- **Fail-Safe Defaults**: Secure defaults for CORS, rate limiting, and error handling
- **Stateless Authentication**: JWT tokens enable horizontal scaling without session storage
- **Database-Driven Authorization**: Supabase RLS policies enforce data access controls at the database level

## Architecture

### High-Level Architecture

```
┌─────────────┐
│   Client    │
│ (Web/CLI)   │
└──────┬──────┘
       │ HTTPS + JWT
       ▼
┌─────────────────────────────────────────┐
│         Express API Server              │
│  ┌───────────────────────────────────┐  │
│  │  Middleware Layer                 │  │
│  │  - Helmet (Security Headers)      │  │
│  │  - CORS (Origin Control)          │  │
│  │  - Rate Limiter                   │  │
│  │  - Body Parser (JSON)             │  │
│  │  - Auth Middleware (JWT)          │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │  Route Layer                      │  │
│  │  - /health                        │  │
│  │  - /api/v1/provider/*             │  │
│  │  - /api/v1/consumer/*             │  │
│  │  - /api/v1/webhook/*              │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │  Controller Layer                 │  │
│  │  - Request validation (Zod)       │  │
│  │  - Business logic orchestration   │  │
│  │  - Response formatting            │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │  Service Layer                    │  │
│  │  - ProviderService                │  │
│  │  - ConsumerService                │  │
│  │  - BookingService                 │  │
│  │  - PaymentService                 │  │
│  └───────────────────────────────────┘  │
│  ┌───────────────────────────────────┐  │
│  │  Data Access Layer                │  │
│  │  - Supabase Client                │  │
│  │  - Database queries               │  │
│  └───────────────────────────────────┘  │
└─────────────────────────────────────────┘
       │
       ▼
┌─────────────────────┐
│   Supabase          │
│  - PostgreSQL       │
│  - Auth (JWT)       │
│  - RLS Policies     │
└─────────────────────┘
```

### Directory Structure

```
apps/api/
├── src/
│   ├── index.ts                 # Server entry point
│   ├── config/
│   │   ├── env.ts              # Environment variable validation
│   │   └── supabase.ts         # Supabase client initialization
│   ├── middleware/
│   │   ├── auth.ts             # JWT authentication middleware
│   │   ├── errorHandler.ts    # Global error handler
│   │   ├── rateLimiter.ts     # Rate limiting configuration
│   │   └── validator.ts       # Zod validation middleware factory
│   ├── routes/
│   │   ├── health.ts           # Health check endpoint
│   │   ├── provider.ts         # Provider endpoints
│   │   ├── consumer.ts         # Consumer endpoints
│   │   └── webhook.ts          # Payment webhook endpoints
│   ├── controllers/
│   │   ├── providerController.ts
│   │   ├── consumerController.ts
│   │   ├── bookingController.ts
│   │   └── webhookController.ts
│   ├── services/
│   │   ├── providerService.ts
│   │   ├── consumerService.ts
│   │   ├── bookingService.ts
│   │   └── paymentService.ts
│   ├── schemas/
│   │   ├── providerSchemas.ts  # Zod schemas for provider endpoints
│   │   ├── consumerSchemas.ts  # Zod schemas for consumer endpoints
│   │   └── webhookSchemas.ts   # Zod schemas for webhooks
│   ├── types/
│   │   ├── database.ts         # Database type definitions
│   │   ├── api.ts              # API request/response types
│   │   └── auth.ts             # Authentication types
│   └── utils/
│       ├── errors.ts           # Custom error classes
│       └── logger.ts           # Logging utility
├── .env.example
├── package.json
└── tsconfig.json
```

## Components and Interfaces

### 1. Server Initialization (index.ts)

**Responsibilities:**
- Load and validate environment variables
- Initialize Supabase client
- Configure middleware stack
- Register route handlers
- Start HTTP server
- Handle graceful shutdown

**Key Code Structure:**
```typescript
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config/env';
import { supabase } from './config/supabase';
import { rateLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';
import healthRouter from './routes/health';
import providerRouter from './routes/provider';
import consumerRouter from './routes/consumer';
import webhookRouter from './routes/webhook';

const app = express();

// Security middleware
app.use(helmet());
app.use(cors({ origin: config.allowedOrigins }));
app.use(rateLimiter);
app.use(express.json({ limit: '1mb' }));

// Routes
app.use('/health', healthRouter);
app.use('/api/v1/provider', providerRouter);
app.use('/api/v1/consumer', consumerRouter);
app.use('/api/v1/webhook', webhookRouter);

// Error handling
app.use(errorHandler);

// Start server
const server = app.listen(config.port, () => {
  console.log(`Server running on port ${config.port}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  server.close(() => process.exit(0));
});
```

### 2. Configuration Module (config/)

**env.ts:**
- Validates required environment variables using Zod
- Provides typed configuration object
- Throws descriptive errors for missing/invalid config

**Required Environment Variables:**
- `PORT`: Server port (default: 3000)
- `SUPABASE_URL`: Supabase project URL
- `SUPABASE_SERVICE_KEY`: Service role key for server-side operations
- `ALLOWED_ORIGINS`: Comma-separated list of allowed CORS origins
- `PAYMENT_WEBHOOK_SECRET`: Secret for verifying payment webhooks
- `NODE_ENV`: Environment (development/production)

**supabase.ts:**
- Creates and exports Supabase client instance
- Uses service role key for bypassing RLS when needed
- Provides helper functions for creating user-scoped clients

### 3. Authentication Middleware (middleware/auth.ts)

**Purpose:** Extract and verify JWT tokens from Authorization header

**Flow:**
1. Extract Bearer token from `Authorization` header
2. Call `supabase.auth.getUser(token)` to verify token
3. If valid, attach user object to `req.user`
4. If invalid/missing, respond with 401 Unauthorized

**Interface:**
```typescript
export interface AuthenticatedRequest extends Request {
  user: {
    id: string;
    email: string;
    role: string;
  };
}

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void>;
```

### 4. Validation Middleware (middleware/validator.ts)

**Purpose:** Factory function that creates middleware for Zod schema validation

**Usage:**
```typescript
import { z } from 'zod';
import { validate } from '../middleware/validator';

const registerSchema = z.object({
  body: z.object({
    gpu_model: z.string().min(1),
    vram_gb: z.number().int().min(1).max(128),
    tunnel_url: z.string().url().startsWith('https://'),
    price_per_hour: z.number().positive()
  })
});

router.post('/register', 
  authenticate,
  validate(registerSchema),
  providerController.register
);
```

**Behavior:**
- Validates `req.body`, `req.query`, and `req.params` against schema
- Returns 400 with detailed error messages on validation failure
- Passes control to next middleware on success

### 5. Rate Limiter (middleware/rateLimiter.ts)

**Configuration:**
- Window: 15 minutes
- Max requests: 100 per IP address
- Response: 429 Too Many Requests with Retry-After header

**Implementation:** Uses `express-rate-limit` package

### 6. Provider Routes (routes/provider.ts)

**Endpoints:**

**POST /api/v1/provider/register**
- Middleware: `authenticate`, `validate(registerSchema)`
- Controller: `providerController.register`
- Purpose: Register provider and GPU

**POST /api/v1/provider/heartbeat**
- Middleware: `authenticate`, `validate(heartbeatSchema)`
- Controller: `providerController.heartbeat`
- Purpose: Update provider liveness

### 7. Consumer Routes (routes/consumer.ts)

**Endpoints:**

**GET /api/v1/consumer/gpus**
- Middleware: `authenticate`, `validate(listGPUsSchema)`
- Controller: `consumerController.listGPUs`
- Purpose: List available GPUs with filtering/sorting

**POST /api/v1/consumer/book**
- Middleware: `authenticate`, `validate(createBookingSchema)`
- Controller: `bookingController.createBooking`
- Purpose: Create booking and initiate payment

**GET /api/v1/consumer/session/:bookingId**
- Middleware: `authenticate`, `validate(getSessionSchema)`
- Controller: `bookingController.getSession`
- Purpose: Retrieve booking/session details

### 8. Webhook Routes (routes/webhook.ts)

**Endpoints:**

**POST /api/v1/webhook/payment**
- Middleware: `verifyWebhookSignature`
- Controller: `webhookController.handlePayment`
- Purpose: Process payment completion from Razorpay/Stripe

**Note:** Webhook endpoints do NOT use JWT authentication; they use signature verification instead

### 9. Provider Service (services/providerService.ts)

**Methods:**

**registerProvider(userId: string, data: RegisterProviderInput): Promise<GPU>**
- Creates provider record if not exists
- Creates GPU record with provided specifications
- Sets provider status to 'active' and GPU status to 'available'
- Returns created GPU object

**updateHeartbeat(userId: string, gpuId: string, metrics?: Metrics): Promise<void>**
- Verifies GPU belongs to user's provider record
- Updates `last_heartbeat_at` timestamp
- Optionally stores metrics (gpu_utilization, memory_used_gb)
- Throws 404 if GPU not found or unauthorized

### 10. Consumer Service (services/consumerService.ts)

**Methods:**

**listAvailableGPUs(filters: GPUFilters): Promise<GPU[]>**
- Queries GPUs with status='available'
- Applies filters: min_vram, max_price
- Applies sorting: price_asc, price_desc, reliability
- Returns array of GPU objects with provider details

**Filters Interface:**
```typescript
interface GPUFilters {
  min_vram?: number;
  max_price?: number;
  sort?: 'price_asc' | 'price_desc' | 'reliability';
}
```

### 11. Booking Service (services/bookingService.ts)

**Methods:**

**createBooking(userId: string, data: CreateBookingInput): Promise<BookingWithPaymentURL>**
- Validates GPU is available
- Calculates total amount (hours * price_per_hour)
- Creates booking record with status='pending'
- Generates payment URL via PaymentService
- Returns booking object with payment_url

**getBooking(userId: string, bookingId: string): Promise<Booking>**
- Retrieves booking by ID
- Verifies booking belongs to user
- Returns booking with all details including jupyter_url

**updateBookingStatus(bookingId: string, status: BookingStatus, updates?: Partial<Booking>): Promise<void>**
- Updates booking status (used by webhook handler)
- Optionally updates other fields (jupyter_url, start_time, etc.)
- Triggers database triggers for GPU status updates

### 12. Payment Service (services/paymentService.ts)

**Methods:**

**generatePaymentURL(booking: Booking): Promise<string>**
- Creates payment intent with Razorpay/Stripe
- Returns checkout URL for user to complete payment
- Stores payment_id in booking record

**verifyWebhookSignature(payload: string, signature: string): boolean**
- Verifies webhook signature using HMAC-SHA256
- Returns true if signature is valid, false otherwise

**processPaymentSuccess(paymentId: string): Promise<void>**
- Finds booking by payment_id
- Updates booking status to 'paid'
- Triggers session provisioning (future: calls orchestration service)

## Data Models

### Database Schema Reference

The API interacts with the following Supabase tables:

**users**
- `id` (UUID, PK): References auth.users
- `email` (TEXT): User email
- `role` (TEXT): 'provider' or 'consumer'
- `full_name`, `avatar_url`, `phone`: Profile fields

**providers**
- `id` (UUID, PK)
- `user_id` (UUID, FK → users): One-to-one relationship
- `tunnel_url` (TEXT): Cloudflare tunnel URL
- `status` (TEXT): 'pending', 'active', 'offline'
- `last_heartbeat_at` (TIMESTAMPTZ)

**gpus**
- `id` (UUID, PK)
- `provider_id` (UUID, FK → providers)
- `model` (TEXT): GPU model name
- `vram_gb` (INTEGER): VRAM capacity
- `cuda_cores` (INTEGER)
- `status` (TEXT): 'available', 'in-use', 'down'
- `price_per_hour` (NUMERIC)
- `reliability_score` (NUMERIC): 0-100

**bookings**
- `id` (UUID, PK)
- `user_id` (UUID, FK → users)
- `gpu_id` (UUID, FK → gpus)
- `provider_id` (UUID, FK → providers)
- `hours` (INTEGER): Booking duration
- `amount` (NUMERIC): Total cost
- `status` (TEXT): 'pending', 'paid', 'active', 'completed', 'failed', 'cancelled'
- `payment_id` (TEXT): External payment provider ID
- `jupyter_url` (TEXT): Session access URL
- `start_time`, `end_time` (TIMESTAMPTZ)

### TypeScript Type Definitions

```typescript
// types/database.ts
export interface User {
  id: string;
  email: string;
  role: 'provider' | 'consumer';
  full_name?: string;
  avatar_url?: string;
}

export interface Provider {
  id: string;
  user_id: string;
  tunnel_url?: string;
  status: 'pending' | 'active' | 'offline';
  last_heartbeat_at?: string;
}

export interface GPU {
  id: string;
  provider_id: string;
  model: string;
  vram_gb: number;
  cuda_cores?: number;
  status: 'available' | 'in-use' | 'down';
  price_per_hour: number;
  reliability_score: number;
}

export interface Booking {
  id: string;
  user_id: string;
  gpu_id: string;
  provider_id: string;
  hours: number;
  amount: number;
  status: 'pending' | 'paid' | 'active' | 'completed' | 'failed' | 'cancelled';
  payment_id?: string;
  jupyter_url?: string;
  start_time?: string;
  end_time?: string;
}
```

## Error Handling

### Error Classes

```typescript
// utils/errors.ts
export class AppError extends Error {
  constructor(
    public statusCode: number,
    public message: string,
    public isOperational: boolean = true
  ) {
    super(message);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = 'Unauthorized') {
    super(401, message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = 'Resource not found') {
    super(404, message);
  }
}

export class ValidationError extends AppError {
  constructor(message: string) {
    super(400, message);
  }
}

export class ConflictError extends AppError {
  constructor(message: string) {
    super(409, message);
  }
}
```

### Global Error Handler

```typescript
// middleware/errorHandler.ts
export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.message,
      ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
    });
    return;
  }

  // Unexpected errors
  console.error('Unexpected error:', err);
  res.status(500).json({
    error: 'Internal server error'
  });
}
```

### Error Handling Strategy

- **Validation Errors (400)**: Zod validation failures return detailed field-level errors
- **Authentication Errors (401)**: Missing/invalid JWT tokens
- **Authorization Errors (403)**: User lacks permission (enforced by RLS)
- **Not Found Errors (404)**: Resource doesn't exist or user doesn't own it
- **Conflict Errors (409)**: GPU not available, booking already exists
- **Rate Limit Errors (429)**: Too many requests
- **Server Errors (500)**: Unexpected errors logged and reported as generic message

## Testing Strategy

### Unit Tests

**Scope:** Individual functions and methods in isolation

**Tools:** Jest, ts-jest

**Coverage:**
- Validation schemas (Zod)
- Service layer methods with mocked Supabase client
- Utility functions (error classes, signature verification)
- Middleware functions with mocked req/res/next

**Example:**
```typescript
describe('ProviderService', () => {
  it('should create provider and GPU on registration', async () => {
    const mockSupabase = createMockSupabase();
    const service = new ProviderService(mockSupabase);
    
    const result = await service.registerProvider('user-123', {
      gpu_model: 'RTX 4090',
      vram_gb: 24,
      tunnel_url: 'https://tunnel.example.com',
      price_per_hour: 2.50
    });
    
    expect(result.model).toBe('RTX 4090');
    expect(mockSupabase.from).toHaveBeenCalledWith('providers');
  });
});
```

### Integration Tests

**Scope:** API endpoints with real Supabase test database

**Tools:** Supertest, Jest

**Setup:**
- Use Supabase local development instance
- Reset database before each test suite
- Create test users with JWT tokens

**Coverage:**
- POST /api/v1/provider/register with valid/invalid data
- GET /api/v1/consumer/gpus with various filters
- POST /api/v1/consumer/book with available/unavailable GPUs
- POST /api/v1/webhook/payment with valid/invalid signatures

**Example:**
```typescript
describe('POST /api/v1/provider/register', () => {
  it('should register GPU with valid token', async () => {
    const response = await request(app)
      .post('/api/v1/provider/register')
      .set('Authorization', `Bearer ${providerToken}`)
      .send({
        gpu_model: 'RTX 4090',
        vram_gb: 24,
        tunnel_url: 'https://tunnel.example.com',
        price_per_hour: 2.50
      });
    
    expect(response.status).toBe(201);
    expect(response.body.model).toBe('RTX 4090');
  });
  
  it('should return 401 without token', async () => {
    const response = await request(app)
      .post('/api/v1/provider/register')
      .send({ gpu_model: 'RTX 4090' });
    
    expect(response.status).toBe(401);
  });
});
```

### Security Tests

**Scope:** Verify security controls are enforced

**Coverage:**
- JWT authentication on protected endpoints
- RLS policies prevent unauthorized data access
- Input validation rejects malicious payloads
- Rate limiting blocks excessive requests
- CORS blocks unauthorized origins
- Webhook signature verification rejects tampered payloads

### Manual Testing

**Scope:** End-to-end flows with real services

**Scenarios:**
1. Provider registration → heartbeat → GPU appears in marketplace
2. Consumer search → booking → payment → session provisioning
3. Webhook delivery → booking activation → GPU status update

## Security Considerations

### Authentication & Authorization

- **JWT Verification**: All protected endpoints verify JWT via Supabase Auth
- **RLS Enforcement**: Database policies ensure users only access their own data
- **Service Role Usage**: Server uses service role key only for webhook handlers and system operations
- **Token Expiry**: JWTs have limited lifetime (configured in Supabase)

### Input Validation

- **Zod Schemas**: All request data validated before processing
- **Parameterized Queries**: Supabase client uses parameterized queries (no SQL injection)
- **URL Validation**: tunnel_url must be HTTPS
- **Numeric Bounds**: hours (1-24), vram_gb (1-128), price_per_hour (>0)

### Rate Limiting

- **Global Limit**: 100 requests per 15 minutes per IP
- **Endpoint-Specific**: Can add stricter limits to expensive operations (e.g., booking creation)

### CORS Configuration

- **Whitelist Origins**: Only allow origins from ALLOWED_ORIGINS env var
- **Credentials**: Allow credentials for cookie-based auth (if needed)
- **Methods**: Restrict to GET, POST, PUT, DELETE

### Webhook Security

- **Signature Verification**: HMAC-SHA256 signature check before processing
- **Replay Protection**: Check timestamp to reject old webhooks
- **Idempotency**: Handle duplicate webhook deliveries gracefully

### Secrets Management

- **Environment Variables**: All secrets loaded from .env (never committed)
- **Azure Key Vault**: Production secrets stored in Key Vault (future)
- **Service Role Key**: Only used server-side, never exposed to clients

### Logging & Monitoring

- **Structured Logging**: Use Winston or Pino for JSON logs
- **Sensitive Data**: Never log tokens, passwords, or payment details
- **Error Tracking**: Integrate Sentry for production error monitoring
- **Audit Trail**: Log all booking state changes and payment events

## Performance Considerations

### Database Optimization

- **Indexes**: Existing indexes on user_id, status, price_per_hour
- **Connection Pooling**: Supabase client handles connection pooling
- **Query Optimization**: Use selective fields, avoid N+1 queries

### Caching Strategy

- **GPU Listings**: Cache available GPUs for 30 seconds (future: Redis)
- **Provider Status**: Cache heartbeat status to reduce DB load
- **Rate Limit Counters**: Use in-memory store (express-rate-limit default)

### Horizontal Scaling

- **Stateless Design**: No server-side sessions, JWT-based auth
- **Load Balancer**: Can run multiple instances behind Azure Load Balancer
- **Database**: Supabase handles read replicas and scaling

## Deployment Considerations

### Environment Configuration

**Development:**
- Local Supabase instance via Docker
- CORS allows localhost origins
- Detailed error messages with stack traces

**Production:**
- Azure App Service or Container Instances
- CORS restricted to production domains
- Generic error messages, detailed logs to monitoring service
- HTTPS enforced via Azure Front Door

### Health Checks

- **Liveness**: GET /health returns 200 if server is running
- **Readiness**: Future: Check Supabase connectivity before marking ready

### Graceful Shutdown

- **SIGTERM Handler**: Close server, wait for in-flight requests
- **Timeout**: Force shutdown after 30 seconds

### Monitoring

- **Metrics**: Request count, response time, error rate
- **Alerts**: Trigger on high error rate, slow responses, or downtime
- **Logs**: Centralized logging to Azure Log Analytics

## Future Enhancements

1. **Session Orchestration**: Integrate with container orchestration service to provision Jupyter sessions
2. **WebSocket Support**: Real-time updates for booking status and session events
3. **Admin Endpoints**: Dashboard for monitoring providers, bookings, and system health
4. **Advanced Filtering**: Search by GPU model, location, availability windows
5. **Booking Extensions**: Allow users to extend active sessions
6. **Provider Reputation**: Track and display provider ratings and reviews
7. **Multi-Currency Support**: Handle payments in different currencies
8. **API Versioning**: Support multiple API versions for backward compatibility
