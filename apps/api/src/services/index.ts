/**
 * Service layer exports
 * This file initializes and wires up service dependencies
 */

import { bookingService } from './bookingService.js';
import { paymentService } from './paymentService.js';

// Wire up service dependencies
// BookingService needs PaymentService for generating payment URLs
bookingService.setPaymentService(paymentService);

// Export all services
export { bookingService } from './bookingService.js';
export { paymentService } from './paymentService.js';
export { providerService } from './providerService.js';
export { consumerService } from './consumerService.js';

// Export types
export type { CreateBookingInput, BookingWithPaymentURL, BookingStatusUpdate } from './bookingService.js';
export type { PaymentWebhookPayload } from './paymentService.js';
