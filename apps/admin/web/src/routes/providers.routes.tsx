/**
 * src/routes/providers.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the Healthcare Providers management feature.
 * Covers provider applications, verification pipeline, and documents.
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { ROUTES } from './paths'
import { RequirePermission } from '@/components/auth/guards'
import { InterviewWorkspace } from '@/features/providers/pages/InterviewWorkspace'

const ProvidersApplicationsPage = lazy(() =>
  import('@/features/providers/pages/ProvidersApplicationsPage').then((m) => ({ default: m.ProvidersApplicationsPage })),
)
const VerificationDocumentsPage = lazy(() =>
  import('@/features/professions/pages/VerificationDocumentsPage').then((m) => ({ default: m.VerificationDocumentsPage })),
)
const ProviderApplicationReviewPage = lazy(() =>
  import('@/features/providers/pages/ProviderApplicationReviewPage').then((m) => ({ default: m.ProviderApplicationReviewPage })),
)

export const providersRoutes = (
  <>
    <Route path={ROUTES.providers} element={<ProvidersApplicationsPage />} />
    <Route path="/interview-workspace" element={<RequirePermission permission="interviews"><InterviewWorkspace/></RequirePermission>} />
    <Route path="/interview-workspace/:id" element={<RequirePermission permission="interviews"><InterviewWorkspace/></RequirePermission>} />
    <Route path={ROUTES.verificationDocuments} element={<VerificationDocumentsPage />} />
    <Route
      path={`${ROUTES.providers}/:applicationId`}
      element={<ProviderApplicationReviewPage />}
    />
  </>
)
