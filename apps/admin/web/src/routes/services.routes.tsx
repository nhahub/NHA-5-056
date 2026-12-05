/**
 * src/routes/services.routes.tsx
 * ------------------------------------------------------------------
 * Route definitions for the Services & Catalog feature (v3).
 * Covers catalog, categories, applications, practical assessments, and legacy cards.
 */

import { lazy } from 'react'
import { Route } from 'react-router'
import { ROUTES } from './paths'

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

export const servicesRoutes = (
  <>
    <Route path={ROUTES.services} element={<ServicesPage />} />
    <Route path={ROUTES.servicesCategories} element={<ServicesPage initialTab="categories" />} />
    <Route path={ROUTES.serviceApplications} element={<ServicesPage initialTab="applications" />} />
    <Route path={ROUTES.practicalAssessments} element={<PracticalAssessmentsPage />} />
    <Route path={`${ROUTES.services}/applications/:applicationId`} element={<ServiceApplicationReviewPage />} />
  </>
)
