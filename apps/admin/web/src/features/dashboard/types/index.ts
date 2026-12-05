/**
 * src/features/dashboard/types/index.ts
 * ------------------------------------------------------------------
 * Types for dashboard data responses.
 */

import type { StaffRole } from '@/types/auth'

// ============================================================================
// Dashboard Section Types
// ============================================================================

// Provider Applications Section
export interface ProvidersSection {
  applications: {
    submitted: number
    under_review: number
    interview_required: number
    approved: number
    rejected: number
  }
  pendingDocuments: number
  oldestWaitingSubmittedAt: string | null
}

// Assessments Section (Interviews + Exams)
export interface AssessmentsSection {
  upcoming: Array<{
    kind: 'interview' | 'exam'
    id: string
    applicationId: string
    providerName: string | null
    scheduledAt: string
    type: string
  }>
  overdue: number
}

// Patients Section
export interface PatientsSection {
  pendingVerifications: number
  oldestPendingAt: string | null
  verifiedTotal: number
  rejectedTotal: number
}

// Services Section
export interface ServicesSection {
  catalogActive: number
  catalogInactive: number
  accessOpen: {
    requested: number
    inAssessment: number
  }
  applicationsPendingReview?: number
  applicationsActionRequired?: number
  assessmentsNeedsScheduling?: number
  assessmentsScheduled?: number
  oldestOpenRequestedAt: string | null
  approvedTotal: number
  publishedCards: number
  upcomingExams: Array<{
    id: string
    serviceAccessId: string
    providerName: string | null
    serviceName: string | null
    scheduledAt: string
    type: string
  }>
  overdueExams: number
}

// Balance Section
export interface BalanceSection {
  pendingTopups: number
  oldestPendingTopupAt: string | null
  pendingTopupsAmount: number // piastres
  providersZeroOrNegative: number
}

// Commission Section
export interface CommissionSection {
  rate: number // decimal (0.1 = 10%)
  percent: number // percentage (10 = 10%)
}

// Bookings Section
export interface BookingsSection {
  open: {
    pending_provider: number
    pending_payment: number
    provider_on_the_way: number
    arrived: number
    confirmed: number
    upcoming: number
    in_progress: number
  }
  completedLast7Days: number
  cancelledLast7Days: number
  staleOpen: number
}

// Staff Section
export interface StaffSection {
  total: number
  active: number
  byRole: {
    owner: number
    'super-admin': number
    admin: number
  }
}

// Operations Section
export interface OperationsSection {
  latest: Array<{
    action: string
    targetModel: string | null
    target: unknown | null
    createdAt: string
    actor: { name: string; role: StaffRole } | null
  }>
}

// ============================================================================
// Dashboard Response Types
// ============================================================================

export interface DashboardResponse {
  status: 'success'
  data: {
    generatedAt: string
    sections: DashboardSections
  }
}

export interface DashboardSections {
  providers?: ProvidersSection | { unavailable: true }
  assessments?: AssessmentsSection | { unavailable: true }
  patients?: PatientsSection | { unavailable: true }
  services?: ServicesSection | { unavailable: true }
  balance?: BalanceSection | { unavailable: true }
  commission?: CommissionSection | { unavailable: true }
  bookings?: BookingsSection | { unavailable: true }
  staff?: StaffSection | { unavailable: true }
  operations?: OperationsSection | { unavailable: true }
}

// ============================================================================
// Section Availability
// ============================================================================

export type SectionKey = keyof DashboardSections
/** Marks a section the signed-in role may not see (or that could not be loaded). */
export type SectionUnavailable = { unavailable: true }

export function isUnavailable<T>(
  section: T | SectionUnavailable | undefined | null,
): section is SectionUnavailable {
  return (
    typeof section === 'object' && section !== null && 'unavailable' in section
  )
}