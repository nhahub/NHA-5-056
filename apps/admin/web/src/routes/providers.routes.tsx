/**
 * src/routes/providers.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the Healthcare Providers management feature.
 * Covers provider applications, verification pipeline, and documents.
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { ROUTES } from './paths'

const ProvidersApplicationsPage = lazy(() =>
  import('@/features/providers/pages/ProvidersApplicationsPage').then((m) => ({ default: m.ProvidersApplicationsPage })),
)
const ProviderApplicationReviewPage = lazy(() =>
  import('@/features/providers/pages/ProviderApplicationReviewPage').then((m) => ({ default: m.ProviderApplicationReviewPage })),
)

export const providersRoutes = (
  <>
    <Route path={ROUTES.providers} element={<ProvidersApplicationsPage />} />
    <Route
      path={`${ROUTES.providers}/:applicationId`}
      element={<ProviderApplicationReviewPage />}
    />
  </>
)
