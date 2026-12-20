/**
 * src/features/finance/types/index.ts
 * ------------------------------------------------------------------
 * Types for Finance API responses matching the backend contracts.
 * All money amounts in Ledger, Balances, Top-ups are integer PIASTRES (1 EGP = 100 piastres).
 * `valueEgp` and `completedValueEgp` in Reports are already in EGP.
 */

import type { StaffRole } from '@/types/auth'

// ---------------------------------------------------------------------------
// Ledger Entry Types
// ---------------------------------------------------------------------------

export type LedgerType = 'welcome_credit' | 'top_up' | 'commission' | 'adjustment'

export interface LedgerEntry {
  id: string
  provider: {
    id: string
    fullName: string | null
  }
  type: LedgerType
  amount: number // piastres (positive for credit, negative for debit)
  balanceAfter: number // piastres
  reference: string | null
  reason: string | null
  createdBy: {
    id: string
    name: string
    email: string
    role: StaffRole
  } | null
  meta: {
    bookingPrice?: number
    rate?: number
  } | null
  createdAt: string
}

export interface LedgerListResponse {
  entries: LedgerEntry[]
  total: number
  page: number
  results: number
}

// ---------------------------------------------------------------------------
// Provider Balance Types
// ---------------------------------------------------------------------------

export interface ProviderBalanceItem {
  provider: {
    id: string
    fullName: string | null
    isApproved: boolean
    profession: {
      code: string
      nameAr: string
    } | null
  }
  balance: number // piastres
  pendingTopups?: number // count of pending top-ups
  lastEntries?: LedgerEntry[]
}

export interface ProvidersListResponse {
  providers: ProviderBalanceItem[]
  total: number
  page: number
  results: number
}

export interface ProviderDetailResponse {
  provider: ProviderBalanceItem['provider']
  balance: number
  pendingTopups: number
  lastEntries: LedgerEntry[]
}

// ---------------------------------------------------------------------------
// Bank Top-up Types
// ---------------------------------------------------------------------------

export type TopupStatus = 'pending' | 'recorded' | 'rejected'

export interface BankTopup {
  id: string
  status: TopupStatus
  amount: number // piastres
  transferReference: string
  createdAt: string
  recordedAt: string | null
  recordedBy: {
    id: string
    name: string
    email: string
    role: StaffRole
  } | null
  rejectionReason: string | null
  provider: {
    id: string
    fullName: string | null
    balance: number // piastres
  } | null
}

export interface TopupsListResponse {
  topups: BankTopup[]
  total: number
  page: number
  results: number
}

export interface TopupDetailResponse {
  topup: BankTopup
}

export interface RecordDirectRequest {
  providerId: string
  amount: number // integer piastres (min 20000 = 200 EGP)
  transferReference: string // 3..64 [A-Za-z0-9 _/-]
  currentPassword: string
}

export interface RecordTopupRequest {
  amount?: number // integer piastres (optional corrected amount from bank statement)
  currentPassword: string
}

export interface RejectTopupRequest {
  rejectionReason: string // 5..500 chars
}

export interface RecordDirectResponse {
  topup: BankTopup
  balanceAfter: number
}

export interface RecordTopupResponse {
  topup: BankTopup
  balanceAfter: number
}

export interface RejectTopupResponse {
  topup: BankTopup
}

// ---------------------------------------------------------------------------
// Adjustment Types
// ---------------------------------------------------------------------------

export interface AdjustmentRequest {
  amount: number // integer piastres (not 0, |amount| <= 1,000,000)
  reason: string // 5..300 chars
  requestId: string // 8..64 [A-Za-z0-9_-]
  currentPassword: string
}

export interface AdjustmentResponse {
  entry: LedgerEntry
  balanceAfter: number
}

// ---------------------------------------------------------------------------
// Commission Types
// ---------------------------------------------------------------------------

export interface CommissionRate {
  rate: number // fraction (0.1 = 10%)
  percent: number // percentage (10 = 10%)
  source: 'setting' | 'default'
  updatedAt: string | null
  updatedBy: { id: string; name: string; email: string; role: string } | null
}

export interface UpdateCommissionRequest {
  rate: number // fraction 0..0.5 with max 4 decimals
  currentPassword: string
}

export interface UpdateCommissionResponse {
  rate: number
  previousRate: number
}

// ---------------------------------------------------------------------------
// Reconciliation Types
// ---------------------------------------------------------------------------

export interface ReconciliationMismatch {
  providerId: string
  fullName: string | null
  balance: number | null // piastres
  ledgerSum: number // piastres
  difference: number // balance - ledgerSum (piastres)
}

export interface ReconciliationReport {
  checkedProviders: number
  ok: boolean
  mismatchCount: number
  mismatches: ReconciliationMismatch[]
}

// ---------------------------------------------------------------------------
// Report Types
// ---------------------------------------------------------------------------

export type ReportGroupBy = 'day' | 'month'

export interface OverviewReport {
  from: string
  to: string
  bookings: {
    created: number
    byStatus: Record<string, number>
    completedValueEgp: number
  }
  money: {
    commissionPiastres: number // positive = platform income
    topUps: {
      count: number
      amountPiastres: number
    }
    adjustmentsNetPiastres: number
  }
  people: {
    newPatients: number
    newProviders: number
    applicationsApproved: number
  }
  catalog: {
    activeCatalogItems: number
    publishedCards: number
  }
}

export interface BookingsSeriesPoint {
  period: string
  total: number
  byStatus: Record<string, number>
}

export interface BookingsReport {
  from: string
  to: string
  groupBy: ReportGroupBy
  series: BookingsSeriesPoint[]
}

export interface RevenueSeriesPoint {
  period: string
  commissionPiastres: number
  topUpsPiastres: number
  adjustmentsNetPiastres: number
  commissionCount: number
}

export interface RevenueReport {
  from: string
  to: string
  groupBy: ReportGroupBy
  series: RevenueSeriesPoint[]
  totals: {
    commissionPiastres: number
    topUpsPiastres: number
    adjustmentsNetPiastres: number
    commissionCount: number
  }
}

export interface TopService {
  catalog: {
    id: string
    code?: string
    nameAr?: string
    nameEn?: string
  }
  bookings: number
  valueEgp: number
}

export interface TopServicesReport {
  from: string
  to: string
  services: TopService[]
}

export interface TopProvider {
  provider: {
    id: string
    fullName: string | null
  }
  bookings: number
  valueEgp: number
}

export interface TopProvidersReport {
  from: string
  to: string
  providers: TopProvider[]
}

// ---------------------------------------------------------------------------
// Query Parameter Types
// ---------------------------------------------------------------------------

export interface ProvidersQueryParams {
  page?: number
  limit?: number
  state?: 'all' | 'zero_or_negative' | 'positive'
  q?: string
}

export interface LedgerQueryParams {
  page?: number
  limit?: number
  providerId?: string
  type?: LedgerType
  from?: string // ISO datetime with timezone
  to?: string // ISO datetime with timezone
}

export interface TopupsQueryParams {
  page?: number
  limit?: number
  status?: TopupStatus | 'all'
  providerId?: string
}

export interface OverviewQueryParams {
  from?: string
  to?: string
}

export interface SeriesQueryParams {
  from?: string
  to?: string
  groupBy?: ReportGroupBy
}

export interface TopQueryParams {
  from?: string
  to?: string
  limit?: number
}
