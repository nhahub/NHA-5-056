/**
 * src/features/dashboard/lib/display.ts
 * ------------------------------------------------------------------
 * Locale-aware display helpers for the Home and Dashboard pages.
 *
 * Arabic counts need the right noun form (طلب واحد · طلبان · 3 طلبات ·
 * 12 طلبًا · 100 طلب), so every "{count} {noun}" phrase goes through
 * `countNoun`, which picks the form with Intl.PluralRules instead of
 * pasting a number in front of a fixed word.
 */

import type { AdminLocale } from '@/features/services/i18n'

const intlLocale = (locale: AdminLocale) => (locale === 'ar' ? 'ar-EG' : 'en-US')
const CAIRO = 'Africa/Cairo'

// ---------------------------------------------------------------------------
// Numbers
// ---------------------------------------------------------------------------

export function formatCount(value: number, locale: AdminLocale): string {
  return new Intl.NumberFormat(intlLocale(locale)).format(value)
}

/** 1240 → "1.2K" / "١٫٢ ألف" — for axis ticks only. */
export function formatCompact(value: number, locale: AdminLocale): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(value)
}

/** 0.934 → "93%" / "٩٣٪". */
export function formatShare(ratio: number, locale: AdminLocale): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(ratio)
}

/** Whole Egyptian pounds from piastres: 765970 → "EGP 7,660" / "‏٧٬٦٦٠ ج.م.‏". */
export function formatPoundsFromPiastres(piastres: number, locale: AdminLocale): string {
  return new Intl.NumberFormat(intlLocale(locale), {
    style: 'currency',
    currency: 'EGP',
    maximumFractionDigits: 0,
  }).format(Math.round(piastres / 100))
}

// ---------------------------------------------------------------------------
// Counted nouns
// ---------------------------------------------------------------------------

interface ArabicForms {
  one: string
  two: string
  /** 3–10 */
  few: string
  /** 11–99 */
  many: string
  /** 0, 100+ */
  other: string
}

interface Noun {
  en: [singular: string, plural: string]
  ar: ArabicForms
}

const NOUNS = {
  application: {
    en: ['application', 'applications'],
    ar: { one: 'طلب واحد', two: 'طلبان', few: 'طلبات', many: 'طلبًا', other: 'طلب' },
  },
  request: {
    en: ['request', 'requests'],
    ar: { one: 'طلب واحد', two: 'طلبان', few: 'طلبات', many: 'طلبًا', other: 'طلب' },
  },
  idCheck: {
    en: ['ID', 'IDs'],
    ar: { one: 'هوية واحدة', two: 'هويتان', few: 'هويات', many: 'هوية', other: 'هوية' },
  },
  visit: {
    en: ['visit', 'visits'],
    ar: { one: 'زيارة واحدة', two: 'زيارتان', few: 'زيارات', many: 'زيارة', other: 'زيارة' },
  },
  booking: {
    en: ['booking', 'bookings'],
    ar: { one: 'حجز واحد', two: 'حجزان', few: 'حجوزات', many: 'حجزًا', other: 'حجز' },
  },
  item: {
    en: ['item', 'items'],
    ar: { one: 'عنصر واحد', two: 'عنصران', few: 'عناصر', many: 'عنصرًا', other: 'عنصر' },
  },
  provider: {
    en: ['provider', 'providers'],
    ar: { one: 'مقدم خدمة واحد', two: 'مقدما خدمة', few: 'مقدمي خدمة', many: 'مقدم خدمة', other: 'مقدم خدمة' },
  },
  transfer: {
    en: ['transfer', 'transfers'],
    ar: { one: 'تحويل واحد', two: 'تحويلان', few: 'تحويلات', many: 'تحويلًا', other: 'تحويل' },
  },
  /** Used after "في" (across N queues), so the dual is genitive. */
  queue: {
    en: ['queue', 'queues'],
    ar: { one: 'قائمة واحدة', two: 'قائمتين', few: 'قوائم', many: 'قائمة', other: 'قائمة' },
  },
  staff: {
    en: ['staff member', 'staff members'],
    ar: { one: 'موظف واحد', two: 'موظفان', few: 'موظفين', many: 'موظفًا', other: 'موظف' },
  },
} satisfies Record<string, Noun>

export type CountedNoun = keyof typeof NOUNS

const arabicPlural = new Intl.PluralRules('ar')

/** "12 applications" · "١٢ طلبًا" · "طلبان" · "طلب واحد". */
export function countNoun(count: number, noun: CountedNoun, locale: AdminLocale): string {
  const entry: Noun = NOUNS[noun]
  if (locale === 'ar') {
    const category = arabicPlural.select(count)
    if (category === 'one') return entry.ar.one
    if (category === 'two') return entry.ar.two
    const word = category === 'few' ? entry.ar.few : category === 'many' ? entry.ar.many : entry.ar.other
    return `${formatCount(count, locale)} ${word}`
  }
  return `${formatCount(count, locale)} ${count === 1 ? entry.en[0] : entry.en[1]}`
}

// ---------------------------------------------------------------------------
// Dates (report periods are Egypt calendar dates: 'YYYY-MM-DD' or 'YYYY-MM')
// ---------------------------------------------------------------------------

function periodToUtcDate(period: string): Date {
  const [year, month, day] = period.split('-').map(Number)
  return new Date(Date.UTC(year, (month || 1) - 1, day || 1))
}

function formatPeriod(period: string, locale: AdminLocale, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat(intlLocale(locale), { ...options, timeZone: 'UTC' }).format(
    periodToUtcDate(period),
  )
}

/** "Sat, Dec 6" — a day in a tooltip. */
export const formatDayTitle = (ymd: string, locale: AdminLocale) =>
  formatPeriod(ymd, locale, { weekday: 'short', month: 'short', day: 'numeric' })

/** "Dec 6" — a day on an axis. */
export const formatDayShort = (ymd: string, locale: AdminLocale) =>
  formatPeriod(ymd, locale, { month: 'short', day: 'numeric' })

/** "December 2026" — a month in a tooltip. */
export const formatMonthTitle = (ym: string, locale: AdminLocale) =>
  formatPeriod(ym, locale, { month: 'long', year: 'numeric' })

/** "Dec" — a month on an axis. */
export const formatMonthShort = (ym: string, locale: AdminLocale) =>
  formatPeriod(ym, locale, { month: 'short' })

const cairoYmd = new Intl.DateTimeFormat('en-CA', {
  timeZone: CAIRO,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

/** "9:35 PM" / "٩:٣٥ م" in Cairo time. */
export function formatClock(iso: string, locale: AdminLocale): string {
  return new Intl.DateTimeFormat(intlLocale(locale), {
    hour: 'numeric',
    minute: '2-digit',
    timeZone: CAIRO,
  }).format(new Date(iso))
}

/** "Today" · "Tomorrow" · "Tue, Dec 8" — relative to today in Cairo. */
export function formatAgendaDay(iso: string, locale: AdminLocale, now: Date = new Date()): string {
  const day = cairoYmd.format(new Date(iso))
  const today = cairoYmd.format(now)
  const tomorrow = cairoYmd.format(new Date(now.getTime() + 24 * 60 * 60 * 1000))
  if (day === today) return locale === 'ar' ? 'اليوم' : 'Today'
  if (day === tomorrow) return locale === 'ar' ? 'غدًا' : 'Tomorrow'
  return formatDayTitle(day, locale)
}

/** "12 minutes ago" / "منذ ١٢ دقيقة". */
export function formatRelative(iso: string, locale: AdminLocale, now: number = Date.now()): string {
  const seconds = Math.round((new Date(iso).getTime() - now) / 1000)
  const formatter = new Intl.RelativeTimeFormat(intlLocale(locale), { numeric: 'auto' })
  const steps: Array<[Intl.RelativeTimeFormatUnit, number]> = [
    ['year', 31536000],
    ['month', 2592000],
    ['week', 604800],
    ['day', 86400],
    ['hour', 3600],
    ['minute', 60],
  ]
  for (const [unit, size] of steps) {
    if (Math.abs(seconds) >= size) return formatter.format(Math.round(seconds / size), unit)
  }
  return formatter.format(0, 'minute')
}

/** Time-of-day greeting from the local clock. */
export function greetingFor(hour: number, locale: AdminLocale): string {
  if (locale === 'ar') return hour >= 5 && hour < 12 ? 'صباح الخير' : 'مساء الخير'
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  return 'Good evening'
}
