/** TanStack Query keys for the patient area. Logout clears the whole cache, so no extra cleanup is needed. */
export const patientKeys = {
  all: ['patient'],
  requests: () => ['patient', 'requests'],
  bookings: () => ['patient', 'bookings'],
  notifications: () => ['patient', 'notifications'],
  featuredServices: () => ['patient', 'featured-services'],
  unreadMessages: () => ['patient', 'unread-messages'],
};
