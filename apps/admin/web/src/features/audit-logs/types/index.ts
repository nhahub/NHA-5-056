/**
 * src/features/audit-logs/types/index.ts
 * ------------------------------------------------------------------
 * Types for Audit Logs API responses matching the backend contracts.
 * Owner-only access for reading audit logs.
 */

// ---------------------------------------------------------------------------
// Audit Log Types
// ---------------------------------------------------------------------------

export interface AuditLogEntry {
  id: string
  action: string
  actor: {
    id: string
    name: string
    email: string
    role: 'owner' | 'super-admin' | 'admin'
  } | null
  target: {
    id: string
    name?: string
    email?: string
    role?: string
    status?: string
    documentType?: string
    fileName?: string
    code?: string
  } | null
  targetModel: string | null
  meta: Record<string, unknown> | null
  ip: string
  userAgent: string
  createdAt: string
}

export interface AuditLogsListResponse {
  status: 'success'
  results: number
  total: number
  page: number
  data: {
    logs: AuditLogEntry[]
  }
}

// ---------------------------------------------------------------------------
// Query Parameter Types
// ---------------------------------------------------------------------------

export interface AuditLogsQueryParams {
  page?: number
  limit?: number
  action?: string
  actor?: string // staff ID
}

// ---------------------------------------------------------------------------
// Action Label Helpers
// ---------------------------------------------------------------------------

/** Readable names (English, Arabic) for the account, medical-privacy and complaint actions */
export const ACTION_TEXT: Record<string, { en: string; ar: string }> = {
  'patient.account_suspended': { en: 'Patient account suspended', ar: 'إيقاف حساب مريض' },
  'patient.account_reactivated': { en: 'Patient account reactivated', ar: 'إعادة تفعيل حساب مريض' },
  'provider.identity_selfie_accessed': { en: 'Provider identity selfie accessed', ar: 'فتح سيلفي هوية مقدم الخدمة' },
  'provider.account_suspended': { en: 'Provider account suspended', ar: 'إيقاف حساب مقدم خدمة' },
  'provider.account_reactivated': { en: 'Provider account reactivated', ar: 'إعادة تفعيل حساب مقدم خدمة' },
  'patient.medical_viewed': { en: 'Patient medical information viewed', ar: 'عرض البيانات الطبية لمريض' },
  'patient.medical_reviewed': { en: 'Patient medical information reviewed', ar: 'مراجعة البيانات الطبية لمريض' },
  'feedback.case_action': { en: 'Complaint case action', ar: 'إجراء على بلاغ' },
  'feedback.review_moderated': { en: 'Review moderated', ar: 'مراجعة تقييم' },
}

export const getActionLabel = (action: string): string => {
  return action
    .split('.')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' → ')
}

export const getActionBadgeClass = (action: string): string => {
  const prefix = action.split('.')[0]
  switch (prefix) {
    case 'login':
      return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
    case 'logout':
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400'
    case 'staff':
      return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400'
    case 'application':
      return 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/30 dark:text-indigo-400'
    case 'document':
      return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400'
    case 'patient':
      return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
    case 'verification':
      return 'bg-teal-100 text-teal-800 dark:bg-teal-900/30 dark:text-teal-400'
    case 'service':
      return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400'
    case 'booking':
      return 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400'
    case 'topup':
      return 'bg-cyan-100 text-cyan-800 dark:bg-cyan-900/30 dark:text-cyan-400'
    case 'commission':
      return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
    case 'balance':
      return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400'
    case 'role':
      return 'bg-violet-100 text-violet-800 dark:bg-violet-900/30 dark:text-violet-400'
    case 'password':
      return 'bg-rose-100 text-rose-800 dark:bg-rose-900/30 dark:text-rose-400'
    case 'mfa':
      return 'bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-900/30 dark:text-fuchsia-400'
    default:
      return 'bg-gray-100 text-gray-800 dark:bg-gray-700/30 dark:text-gray-400'
  }
}