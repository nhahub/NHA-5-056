/**
 * THE ONLY FILE THAT KNOWS THE CLIENT API ROUTES FOR THE PATIENT AREA.
 * Paths are relative to CLIENT_API_URL (the browser calls them through the same-origin /api/v1 rewrite).
 *
 *   EXISTS - documented in docs/06-client-api.md and found in the backend routes
 */
export const PATIENT_ENDPOINTS = {
  // EXISTS: GET /requests -> { data: { requests: [...] }, total, page, limit }
  myRequests: { method: 'GET', path: '/requests' },
  // EXISTS: GET /bookings?status=&page=&limit= -> { data: [booking], pagination }
  myBookings: { method: 'GET', path: '/bookings' },
  // EXISTS: GET /notifications -> { data: [notification], unreadCount, pagination }
  notifications: { method: 'GET', path: '/notifications' },
  // EXISTS (public): GET /catalog/services -> published services
  services: { method: 'GET', path: '/catalog/services' },
  // EXISTS: GET /chat/unread-count -> { data: { unread: N } }
  unreadMessages: { method: 'GET', path: '/chat/unread-count' },
};
