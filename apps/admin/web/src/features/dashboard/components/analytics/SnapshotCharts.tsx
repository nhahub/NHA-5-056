/**
 * src/features/dashboard/components/analytics/SnapshotCharts.tsx
 * ------------------------------------------------------------------
 * The Dashboard charts that show the platform as it stands right now (they
 * do not follow the selected period). Each reads one role-aware section of
 * GET /dashboard:
 *
 *   ProviderPipelineCard     provider applications by review stage
 *   PatientVerificationCard  identity checks: verified, waiting, rejected
 *   ServiceAccessCard        providers' service access, request to published
 *   OpenVisitsCard           open visits by where they stand
 *   TeamCard                 staff accounts by role
 */

import { Link } from 'react-router'
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts'

import { useAdminLocale } from '@/features/services/i18n'
import { usePrefersReducedMotion } from '@/hooks/useMotion'
import { cn } from '@/lib/utils'
import { ROUTES } from '@/routes/paths'
import { ROLE_LABELS } from '@/types/enums'

import { ratio, sumOf, OPEN_STATUSES } from '../../lib/chart'
import { countNoun, formatCount, formatShare } from '../../lib/display'
import type { BookingsSection, PatientsSection, ProvidersSection, ServicesSection, StaffSection } from '../../types'
import { AnalyticsCard, ChartLegend, ChartTooltipCard } from './AnalyticsCard'

interface BarRow {
  id: string
  label: string
  value: number
  color: string
  href?: string
}

/** Labelled horizontal bars; a row with `href` opens that filtered list. */
function BarList({ rows, className }: { rows: BarRow[]; className?: string }) {
  const { locale } = useAdminLocale()
  const peak = Math.max(1, ...rows.map((row) => row.value))
  return (
    <ul className={cn('-mx-2 flex h-full flex-col justify-between', className)}>
      {rows.map((row) => {
        const content = (
          <>
            <span className="flex items-baseline justify-between gap-3 text-sm">
              <span className="truncate text-muted-foreground">{row.label}</span>
              <span className="font-semibold tabular-nums">{formatCount(row.value, locale)}</span>
            </span>
            <span className="mt-1.5 block h-2 rounded-full bg-muted">
              <span
                className="block h-full rounded-full"
                style={{ width: `${Math.max((row.value / peak) * 100, row.value > 0 ? 2 : 0)}%`, background: row.color }}
              />
            </span>
          </>
        )
        const box = 'block rounded-xl px-2 py-1'
        return (
          <li key={row.id}>
            {row.href ? (
              <Link
                to={row.href}
                viewTransition
                className={cn(box, 'transition-colors hover:bg-muted/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring')}
              >
                {content}
              </Link>
            ) : (
              <div className={box}>{content}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}

// ---------------------------------------------------------------------------
// Provider applications
// ---------------------------------------------------------------------------

export function ProviderPipelineCard({ section, className }: { section: ProvidersSection; className?: string }) {
  const { t, locale } = useAdminLocale()
  const apps = section.applications
  const decided = apps.approved + apps.rejected
  const approval = ratio(apps.approved, decided)
  const total = apps.submitted + apps.under_review + apps.interview_required + decided

  const rows: BarRow[] = [
    { id: 'submitted', label: t('New', 'جديدة'), value: apps.submitted, color: 'var(--chart-open)', href: `${ROUTES.providers}?status=submitted` },
    { id: 'under_review', label: t('Under review', 'قيد المراجعة'), value: apps.under_review, color: 'var(--chart-open)', href: `${ROUTES.providers}?status=under_review` },
    { id: 'interview_required', label: t('Interview', 'مقابلة'), value: apps.interview_required, color: 'var(--chart-open)', href: `${ROUTES.providers}?status=interview_required` },
    { id: 'approved', label: t('Approved', 'معتمدة'), value: apps.approved, color: 'var(--chart-done)', href: `${ROUTES.providers}?status=approved` },
    { id: 'rejected', label: t('Rejected', 'مرفوضة'), value: apps.rejected, color: 'var(--chart-cancel)', href: `${ROUTES.providers}?status=rejected` },
  ]

  return (
    <AnalyticsCard
      id="provider-pipeline"
      className={className}
      title={t('Provider applications', 'طلبات انضمام مقدمي الخدمة')}
      insight={
        approval === null
          ? t('No applications decided yet', 'لم يُحسم أي طلب بعد')
          : t(`${formatShare(approval, locale)} of decided applications approved`, `اعتُمد ${formatShare(approval, locale)} من الطلبات المحسومة`)
      }
      status={total === 0 ? 'empty' : 'ready'}
      emptyText={t('No provider applications yet.', 'لا توجد طلبات انضمام بعد.')}
      bodyClassName="h-60"
    >
      <BarList rows={rows} />
    </AnalyticsCard>
  )
}

// ---------------------------------------------------------------------------
// Patient identity checks (half gauge)
// ---------------------------------------------------------------------------

export function PatientVerificationCard({ section, className }: { section: PatientsSection; className?: string }) {
  const { t, locale, isRtl } = useAdminLocale()
  const reducedMotion = usePrefersReducedMotion()
  const slices = [
    { id: 'verified', label: t('Verified', 'موثّقة'), value: section.verifiedTotal, color: 'var(--chart-done)' },
    { id: 'pending', label: t('Waiting', 'بانتظار القرار'), value: section.pendingVerifications, color: 'var(--chart-open)' },
    { id: 'rejected', label: t('Rejected', 'مرفوضة'), value: section.rejectedTotal, color: 'var(--chart-cancel)' },
  ]
  const total = slices.reduce((sum, slice) => sum + slice.value, 0)
  const verifiedShare = ratio(section.verifiedTotal, total)

  return (
    <AnalyticsCard
      id="patient-verification"
      className={className}
      title={t('Patient identity checks', 'التحقق من هوية المرضى')}
      insight={
        section.pendingVerifications > 0
          ? t(`${countNoun(section.pendingVerifications, 'idCheck', locale)} waiting for a decision`, `${countNoun(section.pendingVerifications, 'idCheck', locale)} بانتظار القرار`)
          : t('No IDs waiting for a decision', 'لا توجد هويات بانتظار القرار')
      }
      status={total === 0 ? 'empty' : 'ready'}
      emptyText={t('No identity checks yet.', 'لا توجد طلبات تحقق بعد.')}
      bodyClassName="h-60"
    >
      <div className="flex h-full flex-col">
        <div className="relative min-h-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices.filter((slice) => slice.value > 0)}
                dataKey="value"
                nameKey="label"
                cy="82%"
                startAngle={isRtl ? 0 : 180}
                endAngle={isRtl ? 180 : 0}
                innerRadius="112%"
                outerRadius="150%"
                paddingAngle={1.5}
                cornerRadius={5}
                stroke="none"
                isAnimationActive={!reducedMotion}
              >
                {slices
                  .filter((slice) => slice.value > 0)
                  .map((slice) => (
                    <Cell key={slice.id} fill={slice.color} />
                  ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  const slice = active ? (payload?.[0]?.payload as (typeof slices)[number] | undefined) : undefined
                  if (!slice) return null
                  return <ChartTooltipCard title={slice.label} rows={[{ label: t('Patients', 'المرضى'), value: formatCount(slice.value, locale), color: slice.color }]} />
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-x-0 bottom-[10%] flex flex-col items-center">
            <span className="text-2xl font-semibold tracking-tight tabular-nums">
              {verifiedShare === null ? '—' : formatShare(verifiedShare, locale)}
            </span>
            <span className="text-xs text-muted-foreground">{t('verified', 'نسبة التوثيق')}</span>
          </div>
        </div>
        <ChartLegend
          className="mt-3 justify-center"
          items={slices.map((slice) => ({ id: slice.id, label: slice.label, color: slice.color, value: formatCount(slice.value, locale) }))}
        />
      </div>
    </AnalyticsCard>
  )
}

// ---------------------------------------------------------------------------
// Service access (columns)
// ---------------------------------------------------------------------------

export function ServiceAccessCard({ section, className }: { section: ServicesSection; className?: string }) {
  const { t, locale } = useAdminLocale()
  const reducedMotion = usePrefersReducedMotion()
  const rows = [
    { id: 'requested', label: t('Requested', 'مطلوبة'), value: section.accessOpen.requested, color: 'var(--chart-open)' },
    { id: 'assessment', label: t('In assessment', 'قيد التقييم'), value: section.accessOpen.inAssessment, color: 'var(--chart-open)' },
    { id: 'approved', label: t('Approved', 'معتمدة'), value: section.approvedTotal, color: 'var(--chart-done)' },
    { id: 'published', label: t('Published', 'منشورة'), value: section.publishedCards, color: 'var(--chart-rated)' },
  ]
  const total = rows.reduce((sum, row) => sum + row.value, 0)

  return (
    <AnalyticsCard
      id="service-access"
      className={className}
      title={t('Service access', 'إتاحة الخدمات')}
      insight={t(
        `Active services: ${formatCount(section.catalogActive, locale)} of ${formatCount(section.catalogActive + section.catalogInactive, locale)}`,
        `الخدمات النشطة: ${formatCount(section.catalogActive, locale)} من ${formatCount(section.catalogActive + section.catalogInactive, locale)}`,
      )}
      status={total === 0 ? 'empty' : 'ready'}
      emptyText={t('No provider has asked for a service yet.', 'لم يطلب أي مقدم خدمة إتاحة خدمة بعد.')}
      bodyClassName="h-60"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 22, right: 0, bottom: 0, left: 0 }}>
          <XAxis
            dataKey="label"
            tick={{ fill: 'var(--muted-foreground)', fontSize: 11 }}
            tickLine={false}
            axisLine={{ stroke: 'var(--border)' }}
            interval={0}
          />
          <Tooltip
            cursor={{ fill: 'var(--muted)', opacity: 0.6 }}
            content={({ active, payload }) => {
              const row = active ? (payload?.[0]?.payload as (typeof rows)[number] | undefined) : undefined
              if (!row) return null
              return <ChartTooltipCard title={row.label} rows={[{ label: t('Providers', 'مقدمو الخدمة'), value: formatCount(row.value, locale), color: row.color }]} />
            }}
          />
          <Bar
            dataKey="value"
            radius={[8, 8, 3, 3]}
            maxBarSize={44}
            isAnimationActive={!reducedMotion}
            label={{ position: 'top', fill: 'var(--foreground)', fontSize: 12, fontWeight: 600, formatter: (value: unknown) => formatCount(Number(value), locale) }}
          >
            {rows.map((row) => (
              <Cell key={row.id} fill={row.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </AnalyticsCard>
  )
}

// ---------------------------------------------------------------------------
// Open visits
// ---------------------------------------------------------------------------

export function OpenVisitsCard({ section, className }: { section: BookingsSection; className?: string }) {
  const { t, locale } = useAdminLocale()
  const open = section.open
  const total = sumOf(open, OPEN_STATUSES)
  const status = (id: keyof typeof open) => `${ROUTES.bookings}?status=${id}`

  const rows: BarRow[] = [
    { id: 'pending_provider', label: t('Awaiting provider', 'بانتظار مقدم الخدمة'), value: open.pending_provider, color: 'var(--chart-muted)', href: status('pending_provider') },
    { id: 'pending_payment', label: t('Awaiting payment', 'بانتظار الدفع'), value: open.pending_payment, color: 'var(--chart-muted)', href: status('pending_payment') },
    { id: 'confirmed', label: t('Confirmed', 'مؤكدة'), value: open.confirmed, color: 'var(--chart-open)', href: status('confirmed') },
    { id: 'upcoming', label: t('Upcoming', 'قادمة'), value: open.upcoming, color: 'var(--chart-open)', href: status('upcoming') },
    { id: 'provider_on_the_way', label: t('Provider on the way', 'مقدم الخدمة في الطريق'), value: open.provider_on_the_way, color: 'var(--chart-done)', href: status('provider_on_the_way') },
    { id: 'arrived', label: t('Provider arrived', 'وصل مقدم الخدمة'), value: open.arrived, color: 'var(--chart-done)', href: status('arrived') },
    { id: 'in_progress', label: t('Visit in progress', 'الزيارة جارية'), value: open.in_progress, color: 'var(--chart-done)', href: status('in_progress') },
  ]

  return (
    <AnalyticsCard
      id="open-visits"
      className={className}
      title={t('Open visits', 'الزيارات المفتوحة')}
      insight={
        section.staleOpen > 0
          ? t(
              `${formatCount(total, locale)} open now, ${countNoun(section.staleOpen, 'visit', locale)} past their time`,
              `${formatCount(total, locale)} مفتوحة الآن، منها ${countNoun(section.staleOpen, 'visit', locale)} خارج الموعد`,
            )
          : t(`${formatCount(total, locale)} open now, all on schedule`, `${formatCount(total, locale)} مفتوحة الآن، وكلها في موعدها`)
      }
      status={total === 0 ? 'empty' : 'ready'}
      emptyText={t('No visits are open right now.', 'لا توجد زيارات مفتوحة الآن.')}
      bodyClassName="h-[21rem]"
    >
      <div className="flex h-full flex-col">
        <BarList rows={rows} className="min-h-0 flex-1" />
        <ChartLegend
          className="mt-3 px-2"
          items={[
            { id: 'waiting', label: t('Waiting to start', 'بانتظار البدء'), color: 'var(--chart-muted)' },
            { id: 'scheduled', label: t('Scheduled', 'مجدولة'), color: 'var(--chart-open)' },
            { id: 'live', label: t('Happening now', 'جارية الآن'), color: 'var(--chart-done)' },
          ]}
        />
      </div>
    </AnalyticsCard>
  )
}

// ---------------------------------------------------------------------------
// Team
// ---------------------------------------------------------------------------

export function TeamCard({ section, className }: { section: StaffSection; className?: string }) {
  const { t, text, locale } = useAdminLocale()
  const reducedMotion = usePrefersReducedMotion()
  const slices = [
    { id: 'owner', label: text(ROLE_LABELS.owner), value: section.byRole.owner, color: 'var(--role-owner)' },
    { id: 'super-admin', label: text(ROLE_LABELS['super-admin']), value: section.byRole['super-admin'], color: 'var(--role-super-admin)' },
    { id: 'admin', label: text(ROLE_LABELS.admin), value: section.byRole.admin, color: 'var(--role-admin)' },
  ]

  return (
    <AnalyticsCard
      id="team"
      className={className}
      title={t('Team', 'فريق العمل')}
      insight={t(
        `Active accounts: ${formatCount(section.active, locale)} of ${formatCount(section.total, locale)}`,
        `الحسابات النشطة: ${formatCount(section.active, locale)} من ${formatCount(section.total, locale)}`,
      )}
      status={section.total === 0 ? 'empty' : 'ready'}
      bodyClassName="h-[21rem]"
    >
      <div className="flex h-full flex-col">
        <div className="relative min-h-0 flex-1">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={slices.filter((slice) => slice.value > 0)}
                dataKey="value"
                nameKey="label"
                innerRadius="66%"
                outerRadius="92%"
                paddingAngle={3}
                cornerRadius={6}
                stroke="none"
                isAnimationActive={!reducedMotion}
              >
                {slices
                  .filter((slice) => slice.value > 0)
                  .map((slice) => (
                    <Cell key={slice.id} fill={slice.color} />
                  ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  const slice = active ? (payload?.[0]?.payload as (typeof slices)[number] | undefined) : undefined
                  if (!slice) return null
                  return <ChartTooltipCard title={slice.label} rows={[{ label: t('Accounts', 'الحسابات'), value: formatCount(slice.value, locale), color: slice.color }]} />
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-2xl font-semibold tracking-tight tabular-nums">{formatCount(section.total, locale)}</span>
            <span className="text-xs text-muted-foreground">{t('Staff accounts', 'حسابات الفريق')}</span>
          </div>
        </div>
        <ChartLegend
          className="mt-4 justify-center"
          items={slices.map((slice) => ({ id: slice.id, label: slice.label, color: slice.color, value: formatCount(slice.value, locale) }))}
        />
      </div>
    </AnalyticsCard>
  )
}
