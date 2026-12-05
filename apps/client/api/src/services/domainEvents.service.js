// Domain events (v3): a simple in-process event emitter for booking lifecycle events.
// Phase 10 (Financial Management) will subscribe to these events to handle balance deductions,
// commission recording, refunds, and cancellation penalties — without coupling finance logic
// into the booking service.
//
// For now, this is a stub that logs events. In production, this could be:
// - An in-process EventEmitter (Node.js built-in)
// - A message queue (RabbitMQ, Redis pub/sub)
// - A database outbox pattern for durability
//
// Events emitted:
// - booking.created (when request is selected and booking created)
// - booking.confirmed (when provider accepts pending booking)
// - booking.on_the_way (when provider starts journey)
// - booking.arrived (when provider arrives)
// - booking.started (when service begins)
// - booking.completed (when service ends)
// - booking.cancelled (when booking is cancelled)
// - booking.rated (when patient rates the service)

const { EventEmitter } = require("events");

// In-process event emitter (for now)
const domainEventEmitter = new EventEmitter();

// Set max listeners to avoid warnings in high-traffic scenarios
domainEventEmitter.setMaxListeners(50);

/**
 * Emit a domain event
 * @param {string} eventName - Event name (e.g., "booking.created")
 * @param {object} payload - Event data
 * @returns {boolean} - True if event had listeners
 */
const emit = (eventName, payload) => {
  try {
    console.log(`[DomainEvent] ${eventName}`, {
      bookingId: payload.bookingId,
      status: payload.status,
      timestamp: new Date().toISOString()
    });

    // Emit the event (Phase 10 listeners will handle finance operations)
    return domainEventEmitter.emit(eventName, payload);
  } catch (error) {
    // Events must never break the main operation
    console.error(`[DomainEvent] Error emitting ${eventName}:`, error.message);
    return false;
  }
};

/**
 * Subscribe to a domain event
 * @param {string} eventName - Event name to listen for
 * @param {function} handler - Handler function (async or sync)
 * 
 * Example (Phase 10):
 *   domainEvents.subscribe("booking.completed", async (payload) => {
 *     await recordCommission(payload.bookingId, payload.commissionAmount);
 *   });
 */
const subscribe = (eventName, handler) => {
  domainEventEmitter.on(eventName, (payload) => {
    // Wrap in try/catch to prevent one handler from breaking others
    try {
      const result = handler(payload);
      // If handler is async, catch its errors
      if (result && typeof result.catch === "function") {
        result.catch((error) => {
          console.error(`[DomainEvent] Handler error for ${eventName}:`, error.message);
        });
      }
    } catch (error) {
      console.error(`[DomainEvent] Handler error for ${eventName}:`, error.message);
    }
  });
};

/**
 * Unsubscribe from a domain event
 */
const unsubscribe = (eventName, handler) => {
  domainEventEmitter.off(eventName, handler);
};

/**
 * Remove all listeners (for testing)
 */
const removeAllListeners = (eventName) => {
  if (eventName) {
    domainEventEmitter.removeAllListeners(eventName);
  } else {
    domainEventEmitter.removeAllListeners();
  }
};

// Define event payload types (for documentation)
const EVENT_TYPES = {
  BOOKING_CREATED: "booking.created",
  BOOKING_CONFIRMED: "booking.confirmed",
  BOOKING_ON_THE_WAY: "booking.on_the_way",
  BOOKING_ARRIVED: "booking.arrived",
  BOOKING_STARTED: "booking.started",
  BOOKING_COMPLETED: "booking.completed",
  BOOKING_CANCELLED: "booking.cancelled",
  BOOKING_RATED: "booking.rated"
};

module.exports = {
  emit,
  subscribe,
  unsubscribe,
  removeAllListeners,
  EVENT_TYPES
};

