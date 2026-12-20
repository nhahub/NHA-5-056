/**
 * src/features/dashboard/pages/DashboardOverview.tsx
 * ------------------------------------------------------------------
 * The Dashboard (/dashboard): the platform as charts.
 *
 *   Bookings and revenue   follows the selected period (reports permission)
 *   People and services    live counts from the dashboard sections
 *   Operations now         open visits and the team
 *
 * Home answers "what needs me?"; this page answers "how is it going?" — no
 * KPI cards or task lists are repeated here.
 */

import type { CSSProperties, ReactNode } from 'react'

import { useAdminLocale } from '@/features/services/i18n'
import { useAccess } from '@/hooks/useAccess'
import { formatDateTime } from '@/lib/format'

import { BookingsOutcomeCard, OutcomeMixCard, RevenueCard, TopPerformersCard } from '../components/analytics/ReportCharts'
import {
  OpenVisitsCard,
  PatientVerificationCard,
  ProviderPipelineCard,
  ServiceAccessCard,
  TeamCard,
} from '../components/analytics/SnapshotCharts'
import { SegmentedControl } from '../components/shared/SegmentedControl'
import { useAnalyticsRange } from '../hooks/useAnalyticsRange'
import { useDashboard } from '../hooks/useDashboard'
import { RANGE_KEYS, rangeLabel } from '../lib/ranges'
import { isUnavailable, type DashboardSections } from '../types'

function pick<K extends keyof DashboardSections>(
  sections: DashboardSections,
  key: K,
): Exclude<DashboardSections[K], { unavailable: true } | undefined> | null {
  const section = sections[key]
  if (!section || isUnavailable(section)) return null
  return section as Exclude<DashboardSections[K], { unavailable: true } | undefined>
}

/** A row of cards sharing the width by weight; cards the role cannot see simply drop out. */
function ChartRow({ items }: { items: Array<{ weight: number; node: ReactNode | null }> }) {
  const present = items.filter((item) => item.node)
  if (present.length === 0) return null
  return (
    <div
      className="grid gap-4 lg:[grid-template-columns:var(--row-columns)] lg:gap-5"
      style={{ '--row-columns': present.map((item) => `minmax(0,${item.weight}fr)`).join(' ') } as CSSProperties}
    >
      {present.map((item, index) => (
        <div key={index} className="flex min-w-0 [&>*]:flex-1">
          {item.node}
        </div>
      ))}
    </div>
  )
}

function SectionHeading({ id, title, description, actions }: { id: string; title: string; description: string; actions?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 id={id} className="text-lg font-semibold tracking-tight">
          {title}
        </h2>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </div>
      {actions}
    </div>
  )
}

export function DashboardOverview() {
  const { t, locale } = useAdminLocale()
  const { hasPermission, role } = useAccess()
  const { range, setRange, window } = useAnalyticsRange()
  const { sections, generatedAt, isLoading, isError, refetch } = useDashboard()

  const canReports = hasPermission('reports')
  const providers = pick(sections, 'providers')
  const patients = pick(sections, 'patients')
  const services = pick(sections, 'services')
  const bookings = pick(sections, 'bookings')
  const staff = role !== 'admin' ? pick(sections, 'staff') : null

  const hasPeople = Boolean(providers || patients || services)
  const hasOperations = Boolean(bookings || staff)

  return (
    <div className="space-y-10">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('Dashboard', 'لوحة التحكم')}</h1>
          <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">
            {canReports
              ? t('How bookings, revenue and onboarding are trending.', 'اتجاهات الحجوزات والإيرادات وانضمام مقدمي الخدمة.')
              : t('Where providers, patients and visits stand right now.', 'وضع مقدمي الخدمة والمرضى والزيارات الآن.')}
          </p>
        </div>
        {generatedAt && (
          <p className="text-xs text-muted-foreground">
            {t('Updated', 'آخر تحديث')} <time dateTime={generatedAt}>{formatDateTime(generatedAt)}</time>
          </p>
        )}
      </header>

      {canReports && (
        <section aria-labelledby="sec-bookings" className="space-y-4">
          <SectionHeading
            id="sec-bookings"
            title={t('Bookings and revenue', 'الحجوزات والإيرادات')}
            description={rangeLabel(range, locale)}
            actions={
              <SegmentedControl
                size="md"
                label={t('Period', 'الفترة')}
                value={range}
                onChange={setRange}
                options={RANGE_KEYS.map((key) => ({ value: key, label: rangeLabel(key, locale, 'short') }))}
              />
            }
          />
          <ChartRow
            items={[
              { weight: 2, node: <BookingsOutcomeCard window={window} /> },
              { weight: 1, node: <OutcomeMixCard window={window} /> },
            ]}
          />
          <ChartRow
            items={[
              { weight: 2, node: <RevenueCard window={window} /> },
              { weight: 1, node: <TopPerformersCard window={window} /> },
            ]}
          />
        </section>
      )}

      {isError && !isLoading && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-destructive/30 bg-card px-4 py-3 text-sm">
          <span className="text-destructive">
            {t('Live counts could not load. Check your connection, then try again.', 'تعذر تحميل الأعداد الحالية. تحقق من الاتصال ثم حاول مرة أخرى.')}
          </span>
          <button type="button" onClick={() => void refetch()} className="rounded-full border border-border px-3 py-1 text-xs font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {t('Try again', 'إعادة المحاولة')}
          </button>
        </div>
      )}

      {isLoading && (
        <div className="grid gap-4 lg:grid-cols-3 lg:gap-5" aria-hidden="true">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-80 animate-pulse rounded-[1.4rem] bg-muted" />
          ))}
        </div>
      )}

      {!isLoading && hasPeople && (
        <section aria-labelledby="sec-people" className="space-y-4">
          <SectionHeading
            id="sec-people"
            title={t('Providers, patients and services', 'مقدمو الخدمة والمرضى والخدمات')}
            description={t('Live counts, not affected by the period.', 'أعداد حالية لا تتأثر بالفترة المختارة.')}
          />
          <ChartRow
            items={[
              { weight: 1, node: providers && <ProviderPipelineCard section={providers} /> },
              { weight: 1, node: patients && <PatientVerificationCard section={patients} /> },
              { weight: 1, node: services && <ServiceAccessCard section={services} /> },
            ]}
          />
        </section>
      )}

      {!isLoading && hasOperations && (
        <section aria-labelledby="sec-operations" className="space-y-4">
          <SectionHeading
            id="sec-operations"
            title={t('Operations now', 'العمليات الآن')}
            description={t('Visits in motion and the team running the console.', 'الزيارات الجارية والفريق الذي يدير المنصة.')}
          />
          <ChartRow
            items={[
              { weight: 2, node: bookings && <OpenVisitsCard section={bookings} /> },
              { weight: 1, node: staff && <TeamCard section={staff} /> },
            ]}
          />
        </section>
      )}
    </div>
  )
}

export default DashboardOverview
