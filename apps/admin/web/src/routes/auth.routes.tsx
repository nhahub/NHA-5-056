/**
 * src/routes/auth.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the Authentication feature.
 * Covers login, MFA verification, and MFA enrollment flows via AuthEntry.
 */

import { Route } from 'react-router'
import { AuthEntry } from '@/components/auth/AuthGate'
import { ROUTES } from './paths'

export const authRoutes = (
  <Route path={ROUTES.login} element={<AuthEntry />} />
)
