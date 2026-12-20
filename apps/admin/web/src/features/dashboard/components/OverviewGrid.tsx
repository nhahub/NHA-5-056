import { cn } from '@/lib/utils'
import { ROUTES } from '@/routes/paths'
import { useAccess } from '@/hooks/useAccess'
import { useAdminLocale } from '@/features/services/i18n'
import type { HomeOverview } from '../hooks/useHomeOverview'
import { ActivityFeedCard } from './ActivityFeedCard'
import { AttentionCard } from './AttentionCard'
import { PlatformGrowthCard } from './PlatformGrowthCard'
import { ScheduleCard } from './ScheduleCard'
import { StatCard } from './StatCard'
import { VerificationOverviewCard } from './VerificationOverviewCard'
import { OperationalAnalytics } from './OperationalAnalytics'

export function OverviewGrid({ overview, className }: { overview: HomeOverview; className?: string }) {
  const { t } = useAdminLocale()
  const { hasPermission, role } = useAccess()
  const { kpis, growth, verification, activity, attention, attentionIsError, scheduleEvents, isLoading, isScheduleLoading, isScheduleError, sections } = overview
  return <div className={cn('space-y-5', className)}>
    <section aria-label={t('Platform overview', 'نظرة عامة على المنصة')}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {kpis.map(kpi => <StatCard key={kpi.id} {...kpi} isLoading={isLoading} />)}
      </div>
    </section>
    <div className="grid items-start gap-4 xl:grid-cols-12">
      <AttentionCard className="xl:col-span-5" question={t('What needs your attention today?', 'ما الذي يحتاج إلى اهتمامك اليوم؟')} hint={t('Operational queues awaiting your action.', 'قوائم العمل التي تنتظر إجراءك.')} tasks={attention} isLoading={isScheduleLoading} isError={attentionIsError} />
      <VerificationOverviewCard className="xl:col-span-7" groups={verification.groups} isLoading={verification.isLoading} isError={verification.isError}/>
    </div>
    <div className="grid items-start gap-4 xl:grid-cols-12">
      <PlatformGrowthCard className="xl:col-span-6" metrics={growth.metrics} rangeDays={growth.rangeDays} ranges={growth.rangeOptions} onRangeChange={growth.setRangeDays} canViewReports={growth.canViewReports} isLoading={growth.isLoading} isError={growth.isError} />
      <ScheduleCard className="xl:col-span-6" title={t('Assessment schedule', 'جدول التقييمات')} description={t('Interviews & exams, next 7 days', 'المقابلات والاختبارات خلال الأيام السبعة المقبلة')} events={scheduleEvents} isLoading={isScheduleLoading} isError={isScheduleError} addHref={hasPermission('providers') ? ROUTES.providers : hasPermission('services') ? ROUTES.practicalAssessments : undefined} addLabel={t('Open assessments', 'فتح التقييمات')} />
    </div>
    <OperationalAnalytics sections={sections} loading={isScheduleLoading} />
    <ActivityFeedCard items={activity.items.slice(0,5)} isLoading={activity.isLoading} isError={activity.isError} showAuditLink={role === 'owner'} />
  </div>
}
