/**
 * src/routes/services.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the Services & Catalog feature (v3).
 * Covers catalog, categories, applications, practical assessments, and legacy cards.
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { ROUTES } from './paths'
import { RequirePermission } from '@/components/auth/guards'
import { useAccess } from '@/hooks/useAccess'
import { ServiceApplicationsWorkspace } from '@/features/services/pages/ServiceApplicationsWorkspace'

const ServicesPage = lazy(() =>
  import('@/features/services/pages/ServicesPage').then((m) => ({ default: m.ServicesPage })),
)
const PracticalAssessmentsPage = lazy(() =>
  import('@/features/services/pages/PracticalAssessmentsPage').then((m) => ({
    default: m.PracticalAssessmentsPage,
  })),
)
const ServiceApplicationReviewPage = lazy(() =>
  import('@/features/services/pages/ServiceApplicationReviewPage').then((m) => ({
    default: m.ServiceApplicationReviewPage,
  })),
)

function ApplicationsRoute(){const {hasPermission}=useAccess();return hasPermission('services')?<ServicesPage initialTab="applications"/>:<RequirePermission permission="service_applications"><ServiceApplicationsWorkspace/></RequirePermission>}
export const servicesRoutes = (
  <>
    <Route path={ROUTES.services} element={<RequirePermission permission="services"><ServicesPage /></RequirePermission>} />
    <Route path={ROUTES.servicesCategories} element={<RequirePermission permission="services"><ServicesPage initialTab="categories" /></RequirePermission>} />
    <Route path={ROUTES.serviceApplications} element={<ApplicationsRoute />} />
    <Route path={ROUTES.practicalAssessments} element={<RequirePermission permission="practical_exams"><PracticalAssessmentsPage /></RequirePermission>} />
    <Route path={`${ROUTES.services}/applications/:applicationId`} element={<ServiceApplicationReviewPage />} />
  </>
)
