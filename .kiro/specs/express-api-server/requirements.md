# Requirements Document

## Introduction

The Express API Server is the core backend service for GPU4ALL, a P2P GPU marketplace. It provides RESTful endpoints for provider registration, consumer GPU discovery and booking, payment processing, and session orchestration. The server integrates with Supabase for data persistence and authentication, implements security best practices including JWT authentication, input validation, and secure container operations.

## Glossary

- **API Server**: The Express.js backend application that handles HTTP requests and business logic
- **Supabase Client**: The database and authentication client library for interacting with Supabase services
- **JWT**: JSON Web Token used for stateless authentication
- **Provider**: A user who registers their GPU hardware for rental
- **Consumer**: A user who searches for and books GPU resources
- **GPU Resource**: A registered GPU device available for rental with specifications and pricing
- **Booking**: A reservation of a GPU resource for a specified duration
- **Session**: An active GPU rental period with Jupyter notebook access
- **Health Endpoint**: A diagnostic endpoint that reports server operational status
- **Middleware**: Express.js functions that process requests before reaching route handlers
- **RLS**: Row-Level Security policies in Supabase that enforce data access controls
- **SAS URL**: Shared Access Signature URL for time-limited Azure Blob Storage access
- **Presigned URL**: A time-limited URL with embedded credentials for secure resource access

## Requirements

### Requirement 1

**User Story:** As a system administrator, I want the API server to start successfully and report its health status, so that I can monitor service availability and troubleshoot issues.

#### Acceptance Criteria

1. WHEN THE API Server receives a startup command, THE API Server SHALL bind to the configured port and listen for HTTP requests
2. WHEN THE API Server receives a GET request to the /health endpoint, THE API Server SHALL respond with HTTP status 200 and a JSON payload containing status and timestamp fields
3. WHEN THE API Server fails to start due to port conflicts or missing environment variables, THE API Server SHALL log the error message and terminate with a non-zero exit code
4. THE API Server SHALL load environment variables from a .env file or system environment before initializing services

### Requirement 2

**User Story:** As a developer, I want the API server to initialize the Supabase client with proper configuration, so that database operations and authentication can function correctly.

#### Acceptance Criteria

1. WHEN THE API Server initializes, THE API Server SHALL create a Supabase client instance using SUPABASE_URL and SUPABASE_SERVICE_KEY environment variables
2. IF SUPABASE_URL or SUPABASE_SERVICE_KEY environment variables are missing, THEN THE API Server SHALL throw a configuration error and prevent startup
3. THE API Server SHALL export the Supabase client instance for use by route handlers and middleware
4. THE API Server SHALL use the service role key for server-side operations that bypass Row-Level Security policies

### Requirement 3

**User Story:** As a security engineer, I want the API server to apply security middleware to all requests, so that common web vulnerabilities are mitigated.

#### Acceptance Criteria

1. THE API Server SHALL apply Helmet middleware to set secure HTTP headers on all responses
2. THE API Server SHALL apply CORS middleware with origin restrictions based on the ALLOWED_ORIGINS environment variable
3. IF ALLOWED_ORIGINS environment variable is not set, THEN THE API Server SHALL default to allowing all origins for development purposes
4. THE API Server SHALL apply JSON body parsing middleware with a maximum payload size of 1 megabyte
5. THE API Server SHALL apply rate limiting middleware to prevent denial-of-service attacks with a maximum of 100 requests per 15 minutes per IP address

### Requirement 4

**User Story:** As a consumer, I want to retrieve a list of available GPUs with filtering and sorting options, so that I can find suitable hardware for my workload.

#### Acceptance Criteria

1. WHEN THE API Server receives a GET request to /api/v1/consumer/gpus with valid JWT authentication, THE API Server SHALL query Supabase for GPU resources with status equal to available
2. WHERE min_vram query parameter is provided, THE API Server SHALL filter results to include only GPU resources with vram_gb greater than or equal to the specified value
3. WHERE max_price query parameter is provided, THE API Server SHALL filter results to include only GPU resources with price_per_hour less than or equal to the specified value
4. WHERE sort query parameter equals price_asc, THE API Server SHALL order results by price_per_hour in ascending order
5. WHERE sort query parameter equals price_desc, THE API Server SHALL order results by price_per_hour in descending order
6. WHERE sort query parameter equals reliability, THE API Server SHALL order results by reliability_score in descending order
7. IF authentication token is missing or invalid, THEN THE API Server SHALL respond with HTTP status 401 and an error message

### Requirement 5

**User Story:** As a provider, I want to register my GPU with the marketplace, so that consumers can discover and book my hardware.

#### Acceptance Criteria

1. WHEN THE API Server receives a POST request to /api/v1/provider/register with valid JWT authentication and required fields, THE API Server SHALL create a provider record and GPU record in Supabase
2. THE API Server SHALL validate that gpu_model is a non-empty string, vram_gb is an integer between 1 and 128, and tunnel_url is a valid HTTPS URL
3. THE API Server SHALL extract the user_id from the authenticated JWT token and associate it with the provider record
4. THE API Server SHALL set the GPU status to available and provider status to active upon successful registration
5. IF validation fails for any required field, THEN THE API Server SHALL respond with HTTP status 400 and a descriptive error message
6. WHEN registration succeeds, THE API Server SHALL respond with HTTP status 201 and the created GPU resource details

### Requirement 6

**User Story:** As a provider, I want to send periodic heartbeat signals, so that the system knows my GPU is online and operational.

#### Acceptance Criteria

1. WHEN THE API Server receives a POST request to /api/v1/provider/heartbeat with valid JWT authentication and gpu_id, THE API Server SHALL update the last_heartbeat timestamp for the specified GPU resource
2. THE API Server SHALL validate that the authenticated user owns the provider record associated with the gpu_id
3. WHERE metrics object is provided in the request body, THE API Server SHALL store gpu_utilization and memory_used_gb values in the database
4. IF the gpu_id does not exist or does not belong to the authenticated user, THEN THE API Server SHALL respond with HTTP status 404
5. WHEN heartbeat processing succeeds, THE API Server SHALL respond with HTTP status 200

### Requirement 7

**User Story:** As a consumer, I want to create a booking for a GPU, so that I can reserve hardware for my workload and receive payment instructions.

#### Acceptance Criteria

1. WHEN THE API Server receives a POST request to /api/v1/consumer/book with valid JWT authentication, gpu_id, and hours, THE API Server SHALL validate that the GPU status is available
2. THE API Server SHALL validate that hours is an integer between 1 and 24
3. THE API Server SHALL calculate the total amount by multiplying hours by the GPU price_per_hour
4. THE API Server SHALL create a booking record with status pending and associate it with the authenticated user_id
5. THE API Server SHALL generate a payment URL using the configured payment provider and include it in the response
6. IF the GPU is not available or does not exist, THEN THE API Server SHALL respond with HTTP status 409 and an error message
7. WHEN booking creation succeeds, THE API Server SHALL respond with HTTP status 201 with booking details and payment_url

### Requirement 8

**User Story:** As a consumer, I want to retrieve the status of my booking and session details, so that I can access my Jupyter notebook URL and monitor session progress.

#### Acceptance Criteria

1. WHEN THE API Server receives a GET request to /api/v1/consumer/session/:bookingId with valid JWT authentication, THE API Server SHALL query Supabase for the booking record
2. THE API Server SHALL validate that the booking belongs to the authenticated user_id
3. IF the booking does not exist or does not belong to the authenticated user, THEN THE API Server SHALL respond with HTTP status 404
4. WHEN the booking is found and authorized, THE API Server SHALL respond with HTTP status 200 and the complete booking details including jupyter_url if available

### Requirement 9

**User Story:** As a payment provider, I want to notify the API server of payment completion, so that bookings can be activated and sessions can be provisioned.

#### Acceptance Criteria

1. WHEN THE API Server receives a POST request to /api/v1/webhook/payment, THE API Server SHALL verify the webhook signature using the payment provider secret key
2. IF the signature verification fails, THEN THE API Server SHALL respond with HTTP status 400 and reject the webhook
3. WHEN signature verification succeeds, THE API Server SHALL extract the booking_id from the webhook payload and update the booking status to paid
4. THE API Server SHALL trigger session provisioning logic to deploy the Jupyter container and establish the Cloudflare tunnel
5. WHEN webhook processing completes successfully, THE API Server SHALL respond with HTTP status 200

### Requirement 10

**User Story:** As a security engineer, I want all API endpoints to validate input data against schemas, so that injection attacks and malformed requests are prevented.

#### Acceptance Criteria

1. THE API Server SHALL define Zod validation schemas for all request bodies and query parameters
2. WHEN THE API Server receives a request with invalid data types or missing required fields, THE API Server SHALL respond with HTTP status 400 and a detailed validation error message
3. THE API Server SHALL sanitize all string inputs to prevent SQL injection and XSS attacks
4. THE API Server SHALL reject requests with Content-Length exceeding 1 megabyte
5. THE API Server SHALL use parameterized queries for all database operations to prevent SQL injection
