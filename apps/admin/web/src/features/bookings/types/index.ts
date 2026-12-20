/**
 * src/features/bookings/types/index.ts
 * ------------------------------------------------------------------
 * Types for Bookings API responses matching the backend contracts.
 * Read-only monitoring of bookings (no admin cancel/refund).
 * Prices in EGP, amounts in piastres where applicable.
 */

// ---------------------------------------------------------------------------
// Booking Types
// ---------------------------------------------------------------------------

export type BookingSource = 'service' | 'request' | 'direct'
export type BookingStatus =
  | 'pending_provider'
  | 'pending_payment'
  | 'confirmed'
  | 'upcoming'
  | 'provider_on_the_way'
  | 'arrived'
  | 'in_progress'
  | 'completed'
  | 'rated'
  | 'provider_rejected'
  | 'cancelled'

export type PaymentMethod = 'cash' | 'visa_simulation'
export type PaymentStatus = 'unpaid' | 'paid_cash' | 'paid_simulation' | 'refunded_simulation'
export type CancelledBy = 'patient' | 'provider' | 'admin' | 'system'

export type DeliveryMode = 'home_visit'

/** Why a finished visit is waiting for an admin look (never blocks completion). */
export type VisitReviewFlag = 'under_10_minutes' | 'over_twice_estimate' | 'auto_closed' | 'started_off_schedule'
export type CompletionMethod = 'provider_end_visit' | 'system_auto_close' | 'system_legacy_finalize'

export interface BookingListItem {
  id: string
  status: BookingStatus
  source: BookingSource
  scheduledAt: string // ISO date
  durationMinutes: number
  price: number // EGP
  paymentStatus: PaymentStatus
  createdAt: string
  completedAt: string | null
  completionMethod?: CompletionMethod | null
  visitStartedAt?: string | null
  visitEndedAt?: string | null
  actualVisitDurationSeconds?: number | null
  visitDurationReviewRequired?: boolean
  visitDurationReviewReason?: 'under_10_minutes' | 'over_twice_estimate' | 'auto_closed' | null
  visitReviewFlags?: VisitReviewFlag[]
  visitReviewedAt?: string | null
  completionRequestStatus?: 'pending' | 'disputed' | 'resolved' | null
  completionDeadlineAt?: string | null
  completionDisputedAt?: string | null
  visitDisputeStatus?: 'open' | 'resolved' | null
  cancelledBy: CancelledBy | null
  patient: {
    id: string
    fullName: string | null
  } | null
  provider: {
    id: string
    fullName: string | null
  } | null
  catalog: {
    id: string
    code: string
    nameAr: string
    nameEn?: string
  } | null
  commissionEntry: {
    amount: number // piastres (negative = taken from provider)
    balanceAfter: number // piastres
    rate: number | null
    bookingPrice: number | null // EGP
    createdAt: string
  } | null
}

export interface BookingsListResponse {
  status: 'success'
  results: number
  total: number
  page: number
  data: {
    bookings: BookingListItem[]
  }
}

export interface BookingDetail extends BookingListItem {
  deliveryMode: DeliveryMode
  paymentMethod: PaymentMethod
  cancelReason: string | null
  rejectionReason: string | null
  proposedScheduledAt: string | null
  proposalExpiresAt: string | null
  reminderOneSentAt: string | null
  reminderTwoSentAt: string | null
  serviceId: string | null
  requestId: string | null
  offerId: string | null
  service: {
    id: string
    titleAr: string
    titleEn?: string
  } | null
  patient: BookingListItem['patient'] & {
    phoneMasked: string | null
  } | null
  provider: BookingListItem['provider'] & {
    phoneMasked: string | null
  } | null
  commissionEntry: {
    amount: number // piastres (negative = taken from provider)
    balanceAfter: number // piastres
    rate: number | null
    bookingPrice: number | null // EGP
    createdAt: string
  } | null
  visitVerificationHistory: {
    action: string
    method: string
    verifiedAt: string
    actorRole: string
    actorUserId: string | null
    reason: string | null
  }[]
  completionRequest: {
    status: 'pending' | 'disputed' | 'resolved'
    requestedAt: string
    deadlineAt: string
    providerUserId: string
    confirmedAt: string | null
    confirmedBy: string | null
    disputedAt: string | null
    disputedBy: string | null
    disputeReason: string | null
    resolvedAt: string | null
    resolvedBy: string | null
    resolution: 'approved' | 'rejected' | null
    resolutionReason: string | null
    completionMethod: 'patient_confirmation' | 'automatic_timeout' | 'admin_review' | null
  } | null
  visitReview: {
    reviewedAt: string
    reviewedBy: string | null
    note: string
  } | null
  visitDispute: {
    status: 'open' | 'resolved'
    reason: string
    reportedAt: string
    reportedBy: string | null
    resolvedAt: string | null
    resolvedBy: string | null
    resolution: 'resolve' | 'dismiss' | null
    resolutionReason: string | null
  } | null
}

export interface BookingDetailResponse {
  status: 'success'
  data: {
    booking: BookingDetail
  }
}

// ---------------------------------------------------------------------------
// Query Parameter Types
// ---------------------------------------------------------------------------

export interface BookingsQueryParams {
  stale?: 'true'
  visitReview?: 'pending' | 'reviewed'
  page?: number
  limit?: number
  status?: BookingStatus | 'all'
  source?: BookingSource
  paymentStatus?: PaymentStatus
  providerId?: string
  patientId?: string
  catalogId?: string
  from?: string // YYYY-MM-DD (Cairo date)
  to?: string // YYYY-MM-DD (Cairo date)
  sort?: 'created_desc' | 'scheduled_asc' | 'scheduled_desc'
}

// ---------------------------------------------------------------------------
// Status Label/Badge Helpers
// ---------------------------------------------------------------------------

export const getBookingStatusLabel = (status: BookingStatus): string => {
  switch (status) {
    case 'pending_payment': return 'Awaiting simulated payment'
    case 'pending_provider':
      return 'Awaiting Provider'
    case 'confirmed':
      return 'Confirmed'
    case 'upcoming':
      return 'Upcoming'
    case 'provider_on_the_way': return 'Provider on the way'
    case 'arrived': return 'Arrived'
    case 'in_progress':
      return 'In Progress'
    case 'completed':
      return 'Completed'
    case 'rated':
      return 'Rated'
    case 'provider_rejected':
      return 'Rejected by Provider'
    case 'cancelled':
      return 'Cancelled'
    default:
      return status
  }
}

export const getBookingStatusBadgeClass = (status: BookingStatus): string => {
  switch (status) {
    case 'pending_payment':
    case 'pending_provider':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
    case 'confirmed':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
    case 'upcoming':
    case 'provider_on_the_way':
    case 'arrived':
      return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400'
    case 'in_progress':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400'
    case 'completed':
    case 'rated':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
    case 'provider_rejected':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
    case 'cancelled':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400'
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400'
  }
}

export const getPaymentStatusLabel = (status: PaymentStatus): string => {
  switch (status) {
    case 'unpaid':
      return 'Unpaid'
    case 'paid_simulation': return 'Paid (simulation)'
    case 'refunded_simulation': return 'Refunded (simulation)'
    case 'paid_cash':
      return 'Paid (Cash)'
    default:
      return status
  }
}

export const getPaymentStatusBadgeClass = (status: PaymentStatus): string => {
  switch (status) {
    case 'unpaid':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
    case 'paid_cash':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400'
  }
}

export const getBookingSourceLabel = (source: BookingSource): string => {
  switch (source) {
    case 'service':
      return 'Service'
    case 'request':
      return 'Request'
    case 'direct': return 'Direct'
    default:
      return source
  }
}

export const getCancelledByLabel = (cancelledBy: CancelledBy | null): string => {
  if (!cancelledBy) return '—'
  switch (cancelledBy) {
    case 'patient':
      return 'Patient'
    case 'provider':
      return 'Provider'
    case 'system':
      return 'System'
    case 'admin': return 'Admin'
    default:
      return cancelledBy
  }
}