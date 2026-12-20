/**
 * src/types/api.ts
 * ------------------------------------------------------------------
 * The envelope shapes every backend answer uses (api/ARCHITECTURE.md §4):
 *   success: { status: 'success', data: { ... } }  (lists also carry results/total/page)
 *   error:   { status: 'fail' | 'error', message, code?, details? }
 *
 * Keeping these generic lets each feature type only its own payload.
 */

/** A single-resource answer. */
export interface ApiSingle<T> {
  status: 'success'
  data: T
}

/** A paginated list answer. */
export interface ApiPaginated<T> extends ApiSingle<T> {
  results: number
  total: number
  page: number
}

/** A list that is not paginated (e.g. professions). */
export interface ApiListed<T> {
  status: 'success'
  results: number
  total: number
  data: T
}

/** Just a message (logout, revoke session, ...). */
export interface ApiMessage {
  status: 'success'
  message: string
}

/** Query parameters shared by every list endpoint. */
export interface PageParams {
  page?: number
  limit?: number
}

/**
 * The error object RTK Query hands back (`FetchBaseQueryError`) when the API answers non-2xx.
 * `data` is the parsed error body: { status, message, code?, details? }.
 */
export interface ApiErrorBody {
  status: 'fail' | 'error'
  message: string
  code?: string
  details?: string[]
}

/**
 * The backend's stable error code for "read the blockers and reload" (ARCHITECTURE.md §12):
 * a 400 with `details` listing why an approve/reject could not proceed.
 */
export const NOT_READY_TO_APPROVE = 'NOT_READY_TO_APPROVE'

/** The backend's stable error code for an optimistic-concurrency conflict. */
export const CHANGED_MEANWHILE = 'CHANGED_MEANWHILE'
