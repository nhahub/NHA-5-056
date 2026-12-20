/**
 * src/features/dashboard/hooks/useHomeData.ts
 * ------------------------------------------------------------------
 * Everything the Home page shows, composed from data the console already has:
 *
 *   · useDashboard()        → the role-aware sections of GET /dashboard
 *   · useGetPatientsQuery() → the registered-patients total (list `total`)
 *
 * The hook returns display-ready models (localized text, tones, links) so the
 * Home components stay presentational. Nothing is invented: a module, a queue
 * or an agenda item only appears when its section is available to the role.
 */

import { useMemo } from 'react'
import {
  CalendarClock,
  CalendarX,
  ClipboardList,
  CreditCard,
  HeartPulse,
  KeyRound,
  ShieldCheck,
  Stethoscope,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import { useGetPatientsQuery } from '@/features/patients/api/endpoints'
import { useAdminLocale } from '@/features/services/i18n'
import { useAccess } from '@/hooks/useAccess'
import { useAuth } from '@/hooks/useAuth'
import { ROUTES } from '@/routes/paths'
import { ROLE_LABELS, type StaffRole } from '@/types/enums'

import { OPEN_STATUSES, ratio, sumOf } from '../lib/chart'
import { countNoun, formatCount, formatPoundsFromPiastres, greetingFor } from '../lib/display'
import { isUnavailable, type DashboardSections } from '../types'
import { useDashboard } from './useDashboard'

export type Tone = 'success' | 'warning' | 'danger' | 'info' | 'neutral'

export interface ModuleCardModel {
  id: 'providers' | 'patients' | 'visits' | 'services' | 'finance'
  title: string
  value: string
  /** Shown as "value / total" when present. */
  total?: string
  status: { tone: Tone; text: string }
  href: string
  icon: LucideIcon
}

export interface SpotlightModel {
  title: string
  period: string
  /** Completed ÷ closed visits (0–1), or null when nothing closed yet. */
  share: number | null
  done: string
  closed: string
  caption: string
  note: { tone: 'calm' | 'alert'; text: string }
}

export interface AttentionModel {
  id: string
  label: string
  description: string
  count: number
  href: string
  icon: LucideIcon
  tone: Tone
}

export interface AgendaModel {
  id: string
  kind: 'interview' | 'exam'
  title: string
  subtitle: string
  startsAt: string
  href: string
}

export interface ActivityModel {
  id: string
  label: string
  actorName: string | null
  actorRole: StaffRole | null
  createdAt: string
}

export interface HomeData {
  firstName: string
  roleLabel: string
  greeting: string
  summary: string
  generatedAt?: string
  modules: ModuleCardModel[]
  spotlight: SpotlightModel | null
  attention: AttentionModel[]
  agenda: AgendaModel[]
  /** null when the role cannot read the operations log (only the owner can). */
  activity: ActivityModel[] | null
  isLoading: boolean
  isError: boolean
  refetch: () => void
}

/** Narrows a dashboard section out of its `| { unavailable: true }` union. */
function pick<K extends keyof DashboardSections>(
  sections: DashboardSections,
  key: K,
): Exclude<DashboardSections[K], { unavailable: true } | undefined> | null {
  const section = sections[key]
  if (!section || isUnavailable(section)) return null
  return section as Exclude<DashboardSections[K], { unavailable: true } | undefined>
}

/** `provider_application.approved` → "Provider application approved". */
function humanizeAction(action: string): string {
  const words = action.replace(/[._]+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

const TONE_ORDER: Record<Tone, number> = { danger: 0, warning: 1, info: 2, neutral: 3, success: 4 }

export function useHomeData(): HomeData {
  const { locale, t, text } = useAdminLocale()
  const { user } = useAuth()
  const { hasPermission } = useAccess()
  const { sections, generatedAt, isLoading, isError, refetch } = useDashboard()

  const canPatients = hasPermission('patients')
  const { data: patientsPage } = useGetPatientsQuery({ page: 1, limit: 1 }, { skip: !canPatients })
  const patientsTotal = patientsPage?.total

  return useMemo<HomeData>(() => {
    const providers = pick(sections, 'providers')
    const assessments = pick(sections, 'assessments')
    const patients = pick(sections, 'patients')
    const services = pick(sections, 'services')
    const balance = pick(sections, 'balance')
    const bookings = pick(sections, 'bookings')
    const operations = pick(sections, 'operations')

    const n = (value: number) => formatCount(value, locale)

    // ── Module cards (the 2 × 2 grid) ─────────────────────────────────────
    const modules: ModuleCardModel[] = []

    if (providers) {
      const apps = providers.applications
      const waiting = apps.submitted + apps.under_review + apps.interview_required
      modules.push({
        id: 'providers',
        title: t('Approved providers', 'مقدمو الخدمة المعتمدون'),
        value: n(apps.approved),
        total: n(waiting + apps.approved + apps.rejected),
        status:
          waiting > 0
            ? { tone: 'warning', text: t(`${countNoun(waiting, 'application', locale)} waiting for review`, `${countNoun(waiting, 'application', locale)} بانتظار المراجعة`) }
            : { tone: 'success', text: t('No applications waiting', 'لا توجد طلبات معلّقة') },
        href: waiting > 0 ? `${ROUTES.providers}?status=submitted` : ROUTES.providers,
        icon: UserCheck,
      })
    }

    if (patients) {
      const pending = patients.pendingVerifications
      modules.push({
        id: 'patients',
        title: t('Verified patients', 'المرضى الموثّقون'),
        value: n(patients.verifiedTotal),
        total: patientsTotal !== undefined ? n(patientsTotal) : undefined,
        status:
          pending > 0
            ? { tone: 'warning', text: t(`${countNoun(pending, 'idCheck', locale)} to review`, `${countNoun(pending, 'idCheck', locale)} بانتظار المراجعة`) }
            : { tone: 'success', text: t('All IDs reviewed', 'تمت مراجعة جميع الهويات') },
        href: pending > 0 ? `${ROUTES.patients}?tab=verifications&status=pending` : ROUTES.patients,
        icon: Users,
      })
    }

    if (bookings) {
      const open = sumOf(bookings.open, OPEN_STATUSES)
      modules.push({
        id: 'visits',
        title: t('Visits in progress', 'الزيارات الجارية'),
        value: n(open),
        status:
          bookings.staleOpen > 0
            ? { tone: 'danger', text: t(`${countNoun(bookings.staleOpen, 'visit', locale)} past their time`, `${countNoun(bookings.staleOpen, 'visit', locale)} خارج الموعد`) }
            : { tone: 'success', text: t('All on schedule', 'كلها في موعدها') },
        href: bookings.staleOpen > 0 ? `${ROUTES.bookings}?stale=true` : ROUTES.bookings,
        icon: HeartPulse,
      })
    }

    if (services) {
      const requested = services.accessOpen.requested
      const inAssessment = services.accessOpen.inAssessment
      modules.push({
        id: 'services',
        title: t('Active services', 'الخدمات النشطة'),
        value: n(services.catalogActive),
        total: n(services.catalogActive + services.catalogInactive),
        status:
          requested > 0
            ? { tone: 'warning', text: t(`${countNoun(requested, 'request', locale)} to review`, `${countNoun(requested, 'request', locale)} بانتظار المراجعة`) }
            : inAssessment > 0
              ? { tone: 'info', text: t(`${countNoun(inAssessment, 'provider', locale)} in assessment`, `${countNoun(inAssessment, 'provider', locale)} قيد التقييم`) }
              : { tone: 'success', text: t('No requests waiting', 'لا توجد طلبات معلّقة') },
        href: requested > 0 ? ROUTES.serviceApplications : ROUTES.services,
        icon: Stethoscope,
      })
    }

    if (balance && modules.length < 4) {
      modules.push({
        id: 'finance',
        title: t('Top-ups to confirm', 'شحنات بانتظار التأكيد'),
        value: formatPoundsFromPiastres(balance.pendingTopupsAmount, locale),
        status:
          balance.pendingTopups > 0
            ? { tone: 'warning', text: t(`${countNoun(balance.pendingTopups, 'transfer', locale)} waiting`, `${countNoun(balance.pendingTopups, 'transfer', locale)} بانتظار التأكيد`) }
            : { tone: 'success', text: t('Nothing to confirm', 'لا يوجد ما يحتاج إلى تأكيد') },
        href: `${ROUTES.finance.topups}?status=pending`,
        icon: Wallet,
      })
    }

    // ── Spotlight: how the last 7 days of visits ended ────────────────────
    let spotlight: SpotlightModel | null = null
    if (bookings) {
      const done = bookings.completedLast7Days
      const closed = done + bookings.cancelledLast7Days
      const open = sumOf(bookings.open, OPEN_STATUSES)
      spotlight = {
        title: t('Visit completion', 'إتمام الزيارات'),
        period: t('Last 7 days', 'آخر ٧ أيام'),
        share: ratio(done, closed),
        done: n(done),
        closed: n(closed),
        caption:
          closed > 0
            ? t('completed out of all visits that closed', 'زيارة مكتملة من كل الزيارات التي أُغلقت')
            : t('No visits closed in the last 7 days', 'لم تُغلق أي زيارة خلال آخر ٧ أيام'),
        note:
          bookings.staleOpen > 0
            ? { tone: 'alert', text: t(`${countNoun(bookings.staleOpen, 'visit', locale)} past their time`, `${countNoun(bookings.staleOpen, 'visit', locale)} خارج الموعد`) }
            : { tone: 'calm', text: t(`${countNoun(open, 'visit', locale)} in progress now`, `${countNoun(open, 'visit', locale)} قيد التنفيذ الآن`) },
      }
    }

    // ── Queues that need an action ────────────────────────────────────────
    const attention: AttentionModel[] = []
    if (providers && providers.applications.submitted > 0) {
      attention.push({
        id: 'applications',
        label: t('New provider applications', 'طلبات انضمام جديدة'),
        description: t('Waiting for a first review', 'بانتظار المراجعة الأولى'),
        count: providers.applications.submitted,
        href: `${ROUTES.providers}?status=submitted`,
        icon: ClipboardList,
        tone: 'warning',
      })
    }
    if (patients && patients.pendingVerifications > 0) {
      attention.push({
        id: 'patient-ids',
        label: t('Patient ID checks', 'التحقق من هويات المرضى'),
        description: t('Documents waiting for a decision', 'مستندات بانتظار القرار'),
        count: patients.pendingVerifications,
        href: `${ROUTES.patients}?tab=verifications&status=pending`,
        icon: ShieldCheck,
        tone: 'warning',
      })
    }
    if (services && services.accessOpen.requested > 0) {
      attention.push({
        id: 'service-access',
        label: t('Service access requests', 'طلبات إتاحة الخدمات'),
        description: t('Providers asking to offer a service', 'مقدمو خدمة يطلبون تقديم خدمة'),
        count: services.accessOpen.requested,
        href: ROUTES.serviceApplications,
        icon: KeyRound,
        tone: 'info',
      })
    }
    const overdue = (assessments?.overdue ?? 0) + (services?.overdueExams ?? 0)
    if (overdue > 0) {
      attention.push({
        id: 'overdue-assessments',
        label: t('Overdue assessments', 'تقييمات متأخرة'),
        description: t('Interviews or exams past their time', 'مقابلات أو امتحانات تجاوزت موعدها'),
        count: overdue,
        href: assessments?.overdue ? ROUTES.providers : ROUTES.practicalAssessments,
        icon: CalendarClock,
        tone: 'danger',
      })
    }
    if (balance && balance.pendingTopups > 0) {
      attention.push({
        id: 'topups',
        label: t('Top-ups to confirm', 'شحنات بانتظار التأكيد'),
        description: t(
          `${formatPoundsFromPiastres(balance.pendingTopupsAmount, locale)} waiting to be reconciled`,
          `${formatPoundsFromPiastres(balance.pendingTopupsAmount, locale)} بانتظار المطابقة`,
        ),
        count: balance.pendingTopups,
        href: `${ROUTES.finance.topups}?status=pending`,
        icon: CreditCard,
        tone: 'info',
      })
    }
    if (bookings && bookings.staleOpen > 0) {
      attention.push({
        id: 'stale-visits',
        label: t('Visits past their time', 'زيارات تجاوزت موعدها'),
        description: t('Still open after the scheduled time', 'ما زالت مفتوحة بعد موعدها المحدد'),
        count: bookings.staleOpen,
        href: `${ROUTES.bookings}?stale=true`,
        icon: CalendarX,
        tone: 'danger',
      })
    }
    attention.sort((a, b) => TONE_ORDER[a.tone] - TONE_ORDER[b.tone])

    // ── Agenda: interviews and exams coming up ────────────────────────────
    const agenda: AgendaModel[] = [
      ...(assessments?.upcoming ?? []).map((item) => ({
        id: `assessment-${item.id}`,
        kind: item.kind,
        title: item.providerName ?? t('Provider', 'مقدم خدمة'),
        subtitle:
          item.type === 'online'
            ? t('Provider approval, online', 'اعتماد مقدم خدمة، عن بُعد')
            : item.type === 'offline'
              ? t('Provider approval, in person', 'اعتماد مقدم خدمة، حضوري')
              : t('Provider approval', 'اعتماد مقدم خدمة'),
        startsAt: item.scheduledAt,
        href: ROUTES.providerApplication(item.applicationId),
      })),
      ...(services?.upcomingExams ?? []).map((item) => ({
        id: `exam-${item.id}`,
        kind: 'exam' as const,
        title: item.serviceName ?? t('Service exam', 'امتحان خدمة'),
        subtitle: item.providerName ?? t('Provider', 'مقدم خدمة'),
        startsAt: item.scheduledAt,
        href: ROUTES.practicalAssessments,
      })),
    ]
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .slice(0, 5)

    // ── Recent activity (owner only) ──────────────────────────────────────
    const activity: ActivityModel[] | null = operations
      ? operations.latest.slice(0, 5).map((item, index) => ({
          id: `${item.action}-${item.createdAt}-${index}`,
          label: text(humanizeAction(item.action)),
          actorName: item.actor?.name ?? null,
          actorRole: item.actor?.role ?? null,
          createdAt: item.createdAt,
        }))
      : null

    // ── Greeting ──────────────────────────────────────────────────────────
    const waitingTotal = attention.reduce((sum, task) => sum + task.count, 0)
    const summary =
      attention.length === 0
        ? t('Nothing is waiting for you. Every queue is clear.', 'لا شيء بانتظارك الآن، وكل القوائم خالية.')
        : t(
            `${countNoun(waitingTotal, 'item', locale)} waiting for you across ${countNoun(attention.length, 'queue', locale)}.`,
            `لديك ${countNoun(waitingTotal, 'item', locale)} بانتظار الإجراء في ${countNoun(attention.length, 'queue', locale)}.`,
          )

    const firstName = (user?.name ?? '').trim().split(/\s+/)[0] ?? ''

    return {
      firstName,
      roleLabel: user ? text(ROLE_LABELS[user.role]) : '',
      greeting: greetingFor(new Date().getHours(), locale),
      summary,
      generatedAt,
      modules: modules.slice(0, 4),
      spotlight,
      attention,
      agenda,
      activity,
      isLoading,
      isError,
      refetch: () => void refetch(),
    }
  }, [sections, generatedAt, isLoading, isError, refetch, patientsTotal, locale, t, text, user])
}
