import { adminMessage, getAdminLocale } from '@/features/services/i18n'
const displayLocale = () => getAdminLocale() === 'ar' ? 'ar-EG' : 'en-US'
/**
 * src/lib/format.ts
 * ------------------------------------------------------------------
 * Utility functions for formatting numbers, dates, and currencies.
 */

/**
 * Format a number with thousand separators.
 * Example: formatNumber(1234567) => "1,234,567"
 */
export function formatNumber(value: number | string): string {
  const num = typeof value === 'string' ? parseInt(value, 10) : value
  if (isNaN(num)) return '0'
  return num.toLocaleString(displayLocale())
}

/**
 * Format an EGP amount (already in major currency unit, NOT piastres) for display.
 * Example: formatEgp(1250.5) => "1,250.50 EGP"
 */
export function formatEgp(egp: number): string {
  return `${egp.toLocaleString(displayLocale(), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${adminMessage('EGP')}`
}

/**
 * Format piastres (Egyptian pounds in the smallest unit) to EGP currency.
 * 1 EGP = 100 piastres
 * Example: formatPiastres(100) => "1.00 EGP"
 */
export function formatPiastres(piastres: number): string {
  return formatEgp(piastres / 100)
}

const CAIRO_YMD_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** Today's calendar date (YYYY-MM-DD) in Africa/Cairo timezone. */
export function getCairoDateYmd(date: Date = new Date()): string {
  return CAIRO_YMD_FORMATTER.format(date)
}

/** Add/subtract calendar days on a YYYY-MM-DD string cleanly in UTC. */
export function addDaysYmd(ymd: string, deltaDays: number): string {
  const [year, month, day] = ymd.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day + deltaDays)).toISOString().slice(0, 10)
}

/**
 * Compute UTC ISO boundary pair for an inclusive date filter on `/balance/ledger`,
 * where `from` is inclusive and `to` is exclusive (`from < to`).
 * Uses Africa/Cairo midnight offset safely via Intl.
 */
export function toCairoDayIso(ymd: string): string {
  const [year, month, day] = ymd.split('-').map(Number)
  const partsFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Africa/Cairo',
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
  const offsetMinutes = (date: Date) => {
    const p = partsFmt.formatToParts(date)
    const get = (type: string) => Number(p.find((item) => item.type === type)?.value ?? 0)
    const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second'))
    return Math.round((asUtc - Math.floor(date.getTime() / 1000) * 1000) / 60000)
  }
  const guess = Date.UTC(year, month - 1, day)
  let t = guess - offsetMinutes(new Date(guess)) * 60000
  t = guess - offsetMinutes(new Date(t)) * 60000
  return new Date(t).toISOString()
}

/** Generate an idempotency key safe for backend `[A-Za-z0-9_-]{8,64}`. */
export function generateRequestId(prefix = 'req'): string {
  const raw =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 14)}`
  return `${prefix}_${raw}`.slice(0, 64)
}

/** Check whether a value looks like a 24-hex Mongo ObjectId. */
export function isObjectIdString(value: string): boolean {
  return /^[a-f\d]{24}$/i.test(value.trim())
}

/**
 * Format a date string for display.
 * Uses locale-aware formatting.
 */
export function formatDate(dateString: string, options?: Intl.DateTimeFormatOptions): string {
  const date = new Date(dateString)
  if (isNaN(date.getTime())) return dateString

  const defaultOptions: Intl.DateTimeFormatOptions = {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }

  return date.toLocaleString(displayLocale(), { ...defaultOptions, ...options })
}

/** Format a calendar date without its time component. */
export function formatDateOnly(dateString: string): string {
  return formatDate(dateString, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: undefined,
    minute: undefined,
  })
}

/**
 * Format a date range.
 * Example: formatDateRange('2024-01-01', '2024-01-31')
 */
export function formatDateRange(start: string, end: string): string {
  const startDate = formatDate(start)
  const endDate = formatDate(end)
  return `${startDate} → ${endDate}`
}

/**
 * Turn a backend enum value into a human label.
 * Example: formatEnumLabel('pending_provider') => "Pending provider"
 */
export function formatEnumLabel(value: string): string {
  if (!value) return ''
  const words = value.replace(/[_-]+/g, ' ').trim()
  return adminMessage(words.charAt(0).toUpperCase() + words.slice(1))
}

/**
 * Compute up to two uppercase initials from a display name for avatars.
 * Example: getInitials('Sara Ahmed Ali') => "SA"
 */
export function getInitials(name?: string | null): string {
  if (!name) return '?'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

/**
 * Relative "time ago" label for recency pills.
 * Example: formatRelativeTime(isoString) => "3h ago"
 */
export function formatRelativeTime(dateString: string, now: number = Date.now()): string {
  const date = new Date(dateString)
  const time = date.getTime()
  if (isNaN(time)) return dateString

  const seconds = Math.round((now - time) / 1000)
  const future = seconds < 0

  const units: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['second', 60],
    ['minute', 60],
    ['hour', 24],
    ['day', 30],
    ['month', 12],
    ['year', Number.POSITIVE_INFINITY],
  ]

  let amount = Math.abs(seconds)
  let unit: Intl.RelativeTimeFormatUnit = 'second'

  for (const [candidate, size] of units) {
    unit = candidate
    if (amount < size) break
    amount = amount / size
  }

  const rounded = Math.max(1, Math.round(amount))
  if (getAdminLocale() === 'ar') return new Intl.RelativeTimeFormat('ar-EG', {numeric:'auto'}).format(future ? rounded : -rounded, unit)
  const suffixes: Partial<Record<Intl.RelativeTimeFormatUnit, string>> = {
    second: 's',
    minute: 'm',
    hour: 'h',
    day: 'd',
    month: 'mo',
    year: 'y',
  }

  return `${rounded}${suffixes[unit] ?? ''} ${future ? 'from now' : 'ago'}`
}

/**
 * Format a percentage value.
 * Example: formatPercent(0.125) => "12.5%"
 */
export function formatPercent(value: number, decimals = 2): string {
  return `${(value * 100).toFixed(decimals)}%`
}

/**
 * Format a number as currency (Arabic/Egyptian).
 */
export function formatCurrencyEGP(value: number): string {
  return new Intl.NumberFormat(displayLocale(), {
    style: 'currency',
    currency: 'EGP',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value)
}

/**
 * Format a datetime string for display (date + time).
 * Alias for formatDate with time included by default.
 */
export function formatDateTime(dateString: string, options?: Intl.DateTimeFormatOptions): string {
  return formatDate(dateString, options)
}

/**
 * Format a date string with time (full datetime).
 * Uses locale-aware formatting including time.
 */
export function formatDateTimeFull(dateString: string): string {
  return formatDate(dateString, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}