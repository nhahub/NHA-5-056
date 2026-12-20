/**
 * src/features/dashboard/hooks/useHomeOverview.ts
 * ------------------------------------------------------------------
 * Composes every piece of real data the Home page needs, in one place.
 *
 * Nothing here is invented: the KPIs, the growth totals, the verification
 * pipeline, the recent activity, the schedule are all
 * derived from endpoints and sections that already exist in the console —
 *
 *   · useDashboard()            → providers / patients / services / assessments /
 *                                 balance / bookings / operations sections
 *   · useOverviewReport()       → new patient & provider registrations per range
 *   · useGetPatientsQuery()     → the total patient count (list `total`)
 *
 * The report endpoints sit behind the real `reports` permission, so the
 * role-aware fallbacks below use the dashboard sections instead of showing a
 * permission error on an otherwise healthy page.
 *
 * DATA GAPS (reported, never fabricated):
 *   · The API exposes no per-period time series for new patient / provider
 *     registrations, so "Platform Growth" shows the real range TOTALS from
 *     `/reports/overview` (people.newPatients / people.newProviders).
 *   · There is no "active providers" flag, so the provider KPI uses the
 *     approved-applications count (`providers.applications.approved`).
 */

import { useAdminLocale } from '@/features/services/i18n'
import { useMemo, useState } from 'react'
import {
  BadgeCheck,
  CalendarClock,
  CalendarX,
  ClipboardList,
  CreditCard,
  ShieldCheck,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react'

import { useOverviewReport } from '@/features/finance/hooks/useFinance'
import { useGetPatientsQuery } from '@/features/patients/api/endpoints'
import { useAccess } from '@/hooks/useAccess'
import {
  addDaysYmd,
  formatEnumLabel,
  formatPiastres,
  getCairoDateYmd,
} from '@/lib/format'
import { ROUTES } from '@/routes/paths'

import type { ActivityItem } from '../components/ActivityFeedCard'
import type { AttentionTask } from '../components/AttentionCard'
import type { GrowthMetric } from '../components/PlatformGrowthCard'
import type { ScheduleEvent } from '../components/ScheduleCard'
import type { StatTone } from '../components/StatCard'
import type { TrendRangeOption } from '../components/TrendChartCard'
import type { PipelineGroup } from '../components/VerificationOverviewCard'
import type { AssessmentsSection, OperationsSection, ServicesSection, DashboardSections } from '../types'
import { useDashboard } from './useDashboard'

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface HomeKpi {
  id: string
  label: string
  value: number
  /** Formats the animated number (defaults to a grouped integer). */
  format?: (value: number) => string
  /** Fractional change vs the previous window. `null` hides the comparison pill. */
  delta: number | null
  caption: string
  /** Raw per-period samples driving the card's mini visual (empty = none). */
  series: number[]
  icon: LucideIcon
  /** Icon-well tone (shared with `StatCard`). */
  tone?: StatTone
  /** When set, the whole card links to the module it summarises. */
  href?: string
}

export interface HomeGrowth {
  metrics: GrowthMetric[]
  rangeDays: number
  rangeOptions: TrendRangeOption[]
  setRangeDays: (days: number) => void
  /** The role may read the finance reports (the totals' only source). */
  canViewReports: boolean
  isLoading: boolean
  isError: boolean
}

export interface HomeVerification {
  groups: PipelineGroup[]
  isLoading: boolean
  isError: boolean
}

export interface HomeActivity {
  items: ActivityItem[]
  isLoading: boolean
  isError: boolean
}

export interface HomeOverview {
  kpis: HomeKpi[]
  growth: HomeGrowth
  verification: HomeVerification
  activity: HomeActivity
  attention: AttentionTask[]
  attentionIsError: boolean
  scheduleEvents: ScheduleEvent[]
  sections: DashboardSections
  generatedAt?: string
  isLoading: boolean
  /** Schedule/preview data comes from the dashboard query. */
  isScheduleLoading: boolean
  isScheduleError: boolean
}

// ---------------------------------------------------------------------------
// Constants & helpers
// ---------------------------------------------------------------------------

export const RANGE_OPTIONS: TrendRangeOption[] = [
  { days: 7, label: 'Last 7 days' },
  { days: 30, label: 'Last 30 days' },
  { days: 90, label: 'Last 90 days' },
]

/**
 * How far through the booking lifecycle each status is, used by the table's
 * progress ring. Derived from BOOKING_STATUSES (the backend vocabulary).
 */

/** Narrows a dashboard section out of its `| { unavailable: true }` union. */
function pick<T extends object>(section: T | { unavailable: true } | undefined): T | null {
  if (!section || 'unavailable' in section) return null
  return section
}

/** Fractional change between two samples, or `null` when it cannot be computed. */
function deltaOf(current: number | undefined, previous: number | undefined): number | null {
  if (current === undefined || previous === undefined) return null
  if (previous === 0) return null
  return (current - previous) / previous
}

/** `provider_application.approved` → "Provider application approved". */
function humanizeAction(action: string): string {
  const words = action.replace(/[._]+/g, ' ').trim()
  return words.charAt(0).toUpperCase() + words.slice(1)
}

function assessmentToEvent(item: AssessmentsSection['upcoming'][number], text: (key:string)=>string): ScheduleEvent {
  const provider = item.providerName ?? text('Provider')
  return {
    id: `assessment-${item.id}`,
    kind: item.kind,
    title: provider,
    subtitle: `${formatEnumLabel(item.type)} · ${text(item.kind === "interview" ? "Interview" : "Exam")}`,
    startsAt: item.scheduledAt,
    href: ROUTES.providerApplication(item.applicationId),
    participants: [provider],
  }
}

function examToEvent(item: ServicesSection['upcomingExams'][number], text: (key:string)=>string): ScheduleEvent {
  const provider = item.providerName ?? text('Provider')
  return {
    id: `exam-${item.id}`,
    kind: 'exam',
    title: item.serviceName ?? text('Service exam'),
    subtitle: provider,
    startsAt: item.scheduledAt,
    href: ROUTES.practicalAssessments,
    participants: item.serviceName ? [provider, item.serviceName] : [provider],
  }
}



// ---------------------------------------------------------------------------
// Hook
// ---------------------------------------------------------------------------

export function useHomeOverview(): HomeOverview {
  const { text: adminText } = useAdminLocale()
  const { hasPermission } = useAccess()
  const canViewReports = hasPermission('reports')
  const canViewPatients = hasPermission('patients')

  const [rangeDays, setRangeDays] = useState(30)

  const { sections, generatedAt, isLoading: dashboardLoading, isError: dashboardError } = useDashboard()

  // Current window and the immediately preceding window of equal length.
  const { from, to, previousFrom, previousTo } = useMemo(() => {
    const today = getCairoDateYmd()
    const start = addDaysYmd(today, -(rangeDays - 1))
    const prevEnd = addDaysYmd(start, -1)
    const prevStart = addDaysYmd(prevEnd, -(rangeDays - 1))
    return {
      from: start,
      to: today,
      previousFrom: prevStart,
      previousTo: prevEnd,
    }
  }, [rangeDays])

  const overviewNow = useOverviewReport(from, to)
  const overviewPrevious = useOverviewReport(previousFrom, previousTo)

  // Total patients: the patients list `total` (no filter = every profile).
  const { data: patientsTotalPage, isLoading: patientsTotalLoading } = useGetPatientsQuery(
    { page: 1, limit: 1 },
    { skip: !canViewPatients },
  )


  // ── Dashboard sections (always available to the permitted role) ───────────
  const providers = pick(sections.providers)
  const patientsSection = pick(sections.patients)
  const assessmentsSection = pick(sections.assessments)
  const servicesSection = pick(sections.services)
  const balanceSection = pick(sections.balance)
  const bookingsSection = pick(sections.bookings)
  const operationsSection = pick(sections.operations)

  // ── KPIs — operational indicators from the dashboard sections ─────────────
  const kpis = useMemo<HomeKpi[]>(() => {
    const items: HomeKpi[] = []

    if (providers) {
      const apps = providers.applications
      const pending = apps.submitted + apps.under_review + apps.interview_required

      items.push({
        id: 'approved-providers',
        label: 'Approved Providers',
        value: apps.approved,
        delta: null,
        caption: 'Applications approved on the platform',
        series: [],
        icon: BadgeCheck,
        tone: 'success',
        href: `${ROUTES.providers}?status=approved`,
      })

      items.push({
        id: 'pending-applications',
        label: 'Pending Provider Applications',
        value: pending,
        delta: null,
        caption: adminText("{count} under review · {interviews} interview", {count:apps.under_review,interviews:apps.interview_required}),
        series: [],
        icon: ClipboardList,
        tone: 'warning',
        href: `${ROUTES.providers}?status=submitted`,
      })
    }

    if (patientsTotalPage?.total !== undefined) {
      const verified = patientsSection?.verifiedTotal

      items.push({
        id: 'total-patients',
        label: 'Total Patients',
        value: patientsTotalPage.total,
        delta: null,
        caption: verified !== undefined ? adminText("{count} identity-verified", {count:verified}) : 'Registered patients',
        series: [],
        icon: Users,
        tone: 'info',
        href: ROUTES.patients,
      })

    }
    if (patientsSection) {
      items.push({
        id: 'pending-verifications',
        label: 'Pending Patient Verifications',
        value: patientsSection.pendingVerifications,
        delta: null,
        caption: 'Identity documents awaiting a decision',
        series: [],
        icon: ShieldCheck,
        tone: 'warning',
        href: `${ROUTES.patients}?tab=verifications&status=pending`,
      })
    }

    if (canViewReports && overviewNow.report) {
      items.push({
        id: 'commission',
        label: 'Platform Commission',
        value: overviewNow.report.money.commissionPiastres,
        format: (value) => formatPiastres(value),
        delta: deltaOf(
          overviewNow.report?.money.commissionPiastres,
          overviewPrevious.report?.money.commissionPiastres,
        ),
        caption: adminText("vs previous {days} days", {days:rangeDays}),
        series: [],
        icon: TrendingUp,
        tone: 'neutral',
        href: ROUTES.finance.root,
      })
    }

    // Keep the spec's headline order: providers, patients, pending queues, commission.
    const order = ['approved-providers', 'total-patients', 'pending-applications', 'pending-verifications', 'commission']
    return items.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id))
  }, [
    providers,
    patientsSection,
    canViewPatients,
    canViewReports,
    patientsTotalPage?.total,
    overviewNow.report,
    overviewPrevious.report,
    rangeDays,
    adminText,
  ])

  // ── Platform Growth & Onboarding (real range totals) ──────────────────────
  const growth = useMemo<HomeGrowth>(() => {
    const now = overviewNow.report
    const previous = overviewPrevious.report

    return {
      metrics: [
        {
          id: 'patients',
          label: 'New Patient Registrations',
          value: now?.people.newPatients ?? 0,
          previous: previous?.people.newPatients ?? null,
          delta: deltaOf(now?.people.newPatients, previous?.people.newPatients),
        },
        {
          id: 'providers',
          label: 'New Provider Registrations',
          value: now?.people.newProviders ?? 0,
          previous: previous?.people.newProviders ?? null,
          delta: deltaOf(now?.people.newProviders, previous?.people.newProviders),
        },
      ],
      rangeDays,
      rangeOptions: RANGE_OPTIONS,
      setRangeDays,
      canViewReports,
      isLoading: canViewReports && (overviewNow.isLoading || overviewPrevious.isLoading),
      isError: canViewReports && !overviewNow.isLoading && !now,
    }
  }, [
    canViewReports,
    rangeDays,
    overviewNow.report,
    overviewNow.isLoading,
    overviewNow.error,
    overviewPrevious.report,
    overviewPrevious.isLoading,
  ])

  // ── Verification & Onboarding Overview (real pipeline stages) ─────────────
  const verification = useMemo<HomeVerification>(() => {
    const groups: PipelineGroup[] = []

    if (providers) {
      const apps = providers.applications
      groups.push({
        id: 'applications',
        title: 'Provider applications',
        description: 'Onboarding review pipeline',
        total: apps.submitted + apps.under_review + apps.interview_required + apps.approved + apps.rejected,
        stages: [
          { id: 'submitted', label: 'Submitted', count: apps.submitted, href: `${ROUTES.providers}?status=submitted`, tone: 'info' },
          { id: 'under_review', label: 'Under review', count: apps.under_review, href: `${ROUTES.providers}?status=under_review`, tone: 'progress' },
          { id: 'interview_required', label: 'Interview', count: apps.interview_required, href: `${ROUTES.providers}?status=interview_required`, tone: 'warning' },
          { id: 'approved', label: 'Approved', count: apps.approved, href: `${ROUTES.providers}?status=approved`, tone: 'success' },
          { id: 'rejected', label: 'Rejected', count: apps.rejected, href: `${ROUTES.providers}?status=rejected`, tone: 'danger' },
        ],
      })
    }

    if (patientsSection) {
      groups.push({
        id: 'verifications',
        title: 'Patient verifications',
        description: 'Identity verification pipeline',
        total: patientsSection.pendingVerifications + patientsSection.verifiedTotal + patientsSection.rejectedTotal,
        stages: [
          { id: 'pending', label: 'Pending', count: patientsSection.pendingVerifications, href: `${ROUTES.patients}?tab=verifications&status=pending`, tone: 'warning' },
          { id: 'verified', label: 'Verified', count: patientsSection.verifiedTotal, href: `${ROUTES.patients}?tab=verifications&status=verified`, tone: 'success' },
          { id: 'rejected', label: 'Rejected', count: patientsSection.rejectedTotal, href: `${ROUTES.patients}?tab=verifications&status=rejected`, tone: 'danger' },
        ],
      })
    }

    return { groups, isLoading: dashboardLoading, isError: dashboardError }
  }, [providers, patientsSection, dashboardLoading, dashboardError])

  // ── Recent Platform Activity (real audit log / operations section) ────────
  const activity = useMemo<HomeActivity>(
    () => ({
      items: (operationsSection?.latest ?? []).map(
        (item: OperationsSection['latest'][number], index) => ({
          id: `${item.action}-${item.createdAt}-${index}`,
          label: humanizeAction(item.action),
          targetModel: item.targetModel,
          actorName: item.actor?.name ?? null,
          actorRole: item.actor?.role ?? null,
          createdAt: item.createdAt,
        }),
      ),
      isLoading: dashboardLoading,
      isError: dashboardError,
    }),
    [operationsSection, dashboardLoading, dashboardError],
  )

  // ── "What needs your attention today?" — real pending queues only ─────────
  const attention = useMemo<AttentionTask[]>(() => {
    const tasks: AttentionTask[] = []

    if (providers && providers.applications.submitted > 0) {
      tasks.push({
        id: 'applications-review',
        label: 'New provider applications',
        description: 'Submitted and waiting for a first review',
        count: providers.applications.submitted,
        href: `${ROUTES.providers}?status=submitted`,
        icon: ClipboardList,
        tone: 'warning',
      })
    }

    if (patientsSection && patientsSection.pendingVerifications > 0) {
      tasks.push({
        id: 'patient-verifications',
        label: 'Patient verifications',
        description: 'Identity documents awaiting a decision',
        count: patientsSection.pendingVerifications,
        href: `${ROUTES.patients}?tab=verifications&status=pending`,
        icon: ShieldCheck,
        tone: 'warning',
      })
    }

    const overdueAssessments =
      (assessmentsSection?.overdue ?? 0) + (servicesSection?.overdueExams ?? 0)
    if (overdueAssessments > 0) {
      tasks.push({
        id: 'overdue-assessments',
        label: 'Overdue assessments',
        description: 'Interviews or exams past their scheduled time',
        count: overdueAssessments,
        href: ROUTES.providers,
        icon: CalendarClock,
        tone: 'danger',
      })
    }

    if (balanceSection && balanceSection.pendingTopups > 0) {
      tasks.push({
        id: 'pending-topups',
        label: 'Top-ups awaiting review',
        description: adminText("{amount} to reconcile", {amount:formatPiastres(balanceSection.pendingTopupsAmount)}),
        count: balanceSection.pendingTopups,
        href: `${ROUTES.finance.topups}?status=pending`,
        icon: CreditCard,
        tone: 'info',
      })
    }

    if (bookingsSection && bookingsSection.staleOpen > 0) {
      tasks.push({
        id: 'stale-bookings',
        label: 'Stale bookings',
        description: 'Open bookings left past their scheduled time',
        count: bookingsSection.staleOpen,
        href: `${ROUTES.bookings}?stale=true`,
        icon: CalendarX,
        tone: 'danger',
      })
    }

    return tasks
  }, [adminText, providers, patientsSection, assessmentsSection, servicesSection, balanceSection, bookingsSection])

  // ── Schedule + hero previews (real assessments / exams) ───────────────────
  const scheduleEvents = useMemo<ScheduleEvent[]>(() => {
    const items = [
      ...(assessmentsSection?.upcoming ?? []).map(item=>assessmentToEvent(item,adminText)),
      ...(servicesSection?.upcomingExams ?? []).map(item=>examToEvent(item,adminText)),
    ]
    return items
      .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
      .slice(0, 6)
  }, [assessmentsSection, servicesSection, adminText])



  const scheduleLoading = dashboardLoading
  const scheduleUnavailable =
    !dashboardError && !assessmentsSection && !servicesSection && !dashboardLoading
  const isScheduleError = dashboardError || scheduleUnavailable

  const isLoading =
    dashboardLoading ||
    (canViewPatients && patientsTotalLoading) ||
    (canViewReports && overviewNow.isLoading)

  return {
    kpis,
    growth,
    verification,
    activity,
    attention,
    attentionIsError: dashboardError || (!dashboardLoading && ((hasPermission('providers') && (!providers || !assessmentsSection)) || (hasPermission('patients') && !patientsSection) || (hasPermission('services') && !servicesSection) || (hasPermission('balance') && !balanceSection) || (hasPermission('bookings') && !bookingsSection))),
    scheduleEvents,
    sections,
    generatedAt,
    isLoading,
    isScheduleLoading: scheduleLoading,
    isScheduleError,
  }
}
