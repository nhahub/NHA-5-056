/**
 * src/features/dashboard/lib/chart.ts
 * ------------------------------------------------------------------
 * Small, dependency-free chart helpers shared by the Home column chart and
 * the Dashboard analytics cards.
 */

/** Booking statuses that end a visit successfully. */
export const DONE_STATUSES = ['completed', 'rated'] as const
/** Booking statuses that end a visit without it happening. */
export const CANCELLED_STATUSES = ['cancelled', 'provider_rejected'] as const
/** Booking statuses of a visit that is still moving. */
export const OPEN_STATUSES = [
  'pending_provider',
  'pending_payment',
  'confirmed',
  'upcoming',
  'provider_on_the_way',
  'arrived',
  'in_progress',
] as const

export function sumOf(byStatus: Record<string, number> | undefined, keys: readonly string[]): number {
  if (!byStatus) return 0
  return keys.reduce((total, key) => total + (byStatus[key] ?? 0), 0)
}

/**
 * A readable axis: a "nice" step (1, 2, 2.5, 5 × 10ⁿ) so the ticks land on
 * round numbers, and a top that is a whole number of steps above the maximum.
 * Integer series never get fractional ticks.
 */
export function niceScale(max: number, integer = true, targetSteps = 4): { top: number; ticks: number[] } {
  if (!(max > 0)) return { top: targetSteps, ticks: Array.from({ length: targetSteps + 1 }, (_, i) => i) }

  const raw = max / targetSteps
  const exponent = Math.floor(Math.log10(raw))
  const base = 10 ** exponent
  const fraction = raw / base
  const candidates = integer && exponent <= 0 ? [1, 2, 5, 10] : [1, 2, 2.5, 5, 10]
  let step = (candidates.find((candidate) => fraction <= candidate) ?? 10) * base
  if (integer) step = Math.max(1, Math.round(step))

  const top = Math.ceil(max / step) * step
  const ticks: number[] = []
  for (let value = 0; value <= top + step / 1000; value += step) ticks.push(Number(value.toFixed(6)))
  return { top, ticks }
}

/** Share of `part` in `whole`, or null when there is nothing to divide. */
export function ratio(part: number, whole: number): number | null {
  return whole > 0 ? part / whole : null
}

/** Fractional change between two totals, or null when it cannot be computed. */
export function changeBetween(current: number | undefined, previous: number | undefined): number | null {
  if (current === undefined || previous === undefined || previous === 0) return null
  return (current - previous) / previous
}
