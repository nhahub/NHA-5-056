/**
 * src/lib/response.ts
 * ------------------------------------------------------------------
 * Adapters for the backend's response envelope (api/ARCHITECTURE.md §4):
 *
 *   list:   { status: 'success', results, total, page, data: { <key>: [...] } }
 *   single: { status: 'success', data: { ... } }
 *
 * Slices that expose the raw envelope to their components (Finance, Audit Logs, Bookings,
 * Dashboard) read `data.data` directly — that stays as it is. The slices below normalise the
 * envelope once, in `transformResponse`, so their components receive a flat payload.
 */

/** The envelope every backend list answer is wrapped in. */
export interface ListEnvelope<TData> {
  status: 'success'
  results: number
  total: number
  page: number
  data: TData
}

/** The envelope every backend single-resource answer is wrapped in. */
export interface SingleEnvelope<TData> {
  status: 'success'
  data: TData
}

/** A normalised page: the payload plus the pagination fields the list envelope carries on the side. */
export type Paginated<TData> = TData & { results: number; total: number; page: number }

/** Flatten a paginated list envelope into `{ ...data, results, total, page }`. */
export function unwrapList<TData extends object>(response: ListEnvelope<TData>): Paginated<TData> {
  return { ...response.data, results: response.results, total: response.total, page: response.page }
}

/** Flatten a single-resource envelope into its `data` payload. */
export function unwrapSingle<TData>(response: SingleEnvelope<TData>): TData {
  return response.data
}
