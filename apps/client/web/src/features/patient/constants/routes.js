// Every patient URL in one place (same idea as PROVIDER_ROUTES).
export const PATIENT_ROUTES = Object.freeze({
  dashboard: '/patient/dashboard',
  requests: '/patient/requests',
  newRequest: '/patient/requests/new',
  bookings: '/patient/bookings',
  notifications: '/patient/notifications',
  messages: '/patient/messages',
  following: '/patient/following',
  profile: '/patient/profile',
  verification: '/patient/verification',
  reviews: '/patient/reviews',
  // Public provider search (no sign-in needed)
  providers: '/providers',
  // Public services page (no sign-in needed). Its screen is not built yet.
  browse: '/services',
});

export const bookingRoute = (id) => `${PATIENT_ROUTES.bookings}/${id}`;
export const serviceRoute = (id) => `/services/${id}`;
