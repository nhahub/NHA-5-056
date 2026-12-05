import { formatDateTime } from '@/lib/format'
import { useAdminLocale } from '@/features/services/i18n'
import { OverviewGrid } from '../components/OverviewGrid'
import { useHomeOverview } from '../hooks/useHomeOverview'
export function DashboardOverview() {
  const {t}=useAdminLocale(); const overview=useHomeOverview()
  return <div className="mx-auto max-w-[1500px] space-y-5">
    <header className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold tracking-tight">{t('Dashboard','لوحة التحكم')}</h1><p className="text-sm text-muted-foreground">{t('Platform operations and analytics','عمليات المنصة وتحليلاتها')}</p></div>{overview.generatedAt&&<p className="text-xs text-muted-foreground">{t('Updated','آخر تحديث')} {formatDateTime(overview.generatedAt)}</p>}</header>
    <OverviewGrid overview={overview}/>
  </div>
}
export default DashboardOverview
