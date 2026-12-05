/**
 * src/routes/bookings.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the Bookings & Orders feature.
 * Covers home medical visits, consultations, and appointment tracking.
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { ROUTES } from './paths'

const BookingsPage = lazy(() =>
  import('@/features/bookings/components/BookingsPage').then((m) => ({ default: m.BookingsPage })),
)

export const bookingsRoutes = (
  <Route path={ROUTES.bookings} element={<BookingsPage />} />
)
