/**
 * src/routes/paths.ts
 * ------------------------------------------------------------------
 * The single source of truth for every route path in the admin console.
 *
 * Navigation (sidebar) and routing (AppRoutes) both read from here, so a path is never spelled out
 * twice and can be renamed in one place.
 */

export const ROUTES = {
  /** Public entry: password form, or the two-factor step the backend asked for. */
  login: '/login',

  /** Authenticated landing page (Control Center). Also mounted at the index route. */
  root: '/',
  dashboard: '/dashboard',
  notifications: '/notifications',
  /** Authenticated Staff self-profile (not a provider professional profile). */
  profile: '/profile',

  finance: {
    root: '/finance',
    balances: '/finance/balances',
    ledger: '/finance/ledger',
    topups: '/finance/topups',
    commission: '/finance/commission',
    reconciliation: '/finance/reconciliation',
    reports: '/finance/reports',
  },

  providers: '/providers',
  /** What patients and providers upload to get verified; provider types' document lists are edited here. */
  verificationDocuments: '/verification-documents',
  /** Dedicated review page for one provider application: `/providers/:applicationId`. */
  providerApplication: (applicationId: string) => `/providers/${applicationId}`,
  patients: '/patients',
  services: '/services',
  servicesCategories: '/services/categories',
  serviceApplications: '/services/applications',
  practicalAssessments: '/services/practical-assessments',
  serviceApplication: (applicationId: string) => `/services/applications/${applicationId}`,
  bookings: '/bookings',
  complaints: '/complaints',
  reviews: '/reviews',

  staff: '/staff',
  auditLogs: '/audit-logs',
} as const
