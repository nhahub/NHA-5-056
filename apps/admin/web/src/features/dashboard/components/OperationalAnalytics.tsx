import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { useAdminLocale } from '@/features/services/i18n'
import { formatNumber, formatPiastres } from '@/lib/format'
import { ROUTES } from '@/routes/paths'
import { useAccess } from '@/hooks/useAccess'
import { isUnavailable, type DashboardSections } from '../types'

type Item = { label: string; value: number; color: string; href?: string }
function Distribution({ items, title }: { items: Item[]; title: string }) {
  const sum = items.reduce((acc, item) => acc + item.value, 0)
  return <div className="space-y-3">
    <div role="img" aria-label={`${title}: ${items.map(item=>`${item.label}: ${formatNumber(item.value)}`).join(' · ')}`} className="flex h-3 overflow-hidden rounded-full bg-muted">
      {items.filter(item=>item.value>0).map(item=><div key={item.label} className={item.color} style={{width:`${sum ? item.value/sum*100 : 0}%`}} />)}
    </div>
    <div className="grid grid-cols-2 gap-2">{items.map(item=>{
      const content=<><span className="flex items-center gap-2 text-xs text-muted-foreground"><span className={`h-2 w-2 shrink-0 rounded-full ${item.color}`} />{item.label}</span><strong className="text-lg tabular-nums">{formatNumber(item.value)}</strong></>
      return item.href ? <Link key={item.label} to={item.href} className="flex flex-col gap-1 rounded-lg border p-2 hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring">{content}</Link> : <div key={item.label} className="flex flex-col gap-1 rounded-lg border p-2">{content}</div>
    })}</div>
  </div>
}
function Panel({title, href, children}: {title:string; href?:string; children:ReactNode}) {
  const { t }=useAdminLocale()
  return <Card className="min-w-0"><CardHeader className="flex flex-row items-center justify-between gap-2 pb-3"><CardTitle className="text-sm">{title}</CardTitle>{href&&<Link className="text-xs font-medium text-primary hover:underline" to={href}>{t('View details','عرض التفاصيل')}</Link>}</CardHeader><CardContent className="space-y-3">{children}</CardContent></Card>
}
function available<T extends object>(value:T|{unavailable:true}|undefined):T|undefined{return value&&!isUnavailable(value)?value as T:undefined}
export function OperationalAnalytics({sections,loading}:{sections:DashboardSections;loading:boolean}) {
  const {t}=useAdminLocale(); const {hasPermission,role}=useAccess()
  const services=available(sections.services), balance=available(sections.balance), commission=available(sections.commission), bookings=available(sections.bookings), staff=available(sections.staff)
  const status=(en:string,ar:string,value:number,color:string,href?:string):Item=>({label:t(en,ar),value,color,href})
  const blue='bg-info-foreground', green='bg-success-foreground', amber='bg-warning-foreground', neutral='bg-muted-foreground'
  return <section className="space-y-3" aria-label={t('Operational analytics','التحليلات التشغيلية')}>
    <h2 className="text-lg font-semibold">{t('Operational analytics','التحليلات التشغيلية')}</h2>
    {loading&&<p role="status" className="text-sm text-muted-foreground">{t('Loading…','جارٍ التحميل…')}</p>}
    {!loading&&<div className="grid items-start gap-4 md:grid-cols-2 2xl:grid-cols-3">
      {services&&hasPermission('services')&&<Panel title={t('Services','الخدمات')} href={ROUTES.services}>
        <Distribution title={t('Catalog availability','إتاحة الكتالوج')} items={[status('Active catalog','الكتالوج النشط',services.catalogActive,green),status('Inactive','غير نشط',services.catalogInactive,neutral)]}/>
        <div className="grid grid-cols-3 gap-2 text-xs text-muted-foreground">{[status('Open requests','الطلبات المفتوحة',services.accessOpen.requested,blue,ROUTES.serviceApplications),status('In assessment','قيد التقييم',services.accessOpen.inAssessment,amber,ROUTES.practicalAssessments),status('Published cards','البطاقات المنشورة',services.publishedCards,green,ROUTES.services)].map(item=><Link key={item.label} to={item.href!} className="rounded-lg border p-2"><strong className="block text-base text-foreground">{formatNumber(item.value)}</strong>{item.label}</Link>)}</div>
      </Panel>}
      {balance&&hasPermission('balance')&&<Panel title={t('Financials','الشؤون المالية')} href={ROUTES.finance.root}><Link to={`${ROUTES.finance.topups}?status=pending`} className="block rounded-lg border p-3"><span className="text-xs text-muted-foreground">{t('Pending top-ups','عمليات الشحن المعلقة')}</span><strong className="block text-xl">{formatPiastres(balance.pendingTopupsAmount)}</strong><span className="text-xs">{formatNumber(balance.pendingTopups)}</span></Link><Link to={ROUTES.finance.balances} className="block rounded-lg border p-3 text-sm">{t('Zero/negative balance','أرصدة صفرية أو سالبة')}: <strong>{formatNumber(balance.providersZeroOrNegative)}</strong></Link></Panel>}
      {commission&&hasPermission('commission')&&<Panel title={t('Commission','العمولة')} href={ROUTES.finance.commission}><strong className="block text-3xl text-primary">{commission.percent}%</strong><p className="text-xs text-muted-foreground">{t('Current commission rate','نسبة العمولة الحالية')}</p></Panel>}
      {bookings&&hasPermission('bookings')&&<Panel title={t('Bookings','الحجوزات')} href={ROUTES.bookings}><Distribution title={t('Tracked booking statuses','حالات الحجوزات المشمولة في الإحصاء')} items={[status('Confirmed','مؤكد',bookings.open.confirmed,green,`${ROUTES.bookings}?status=confirmed`),status('Upcoming','قادمة',bookings.open.upcoming,blue,`${ROUTES.bookings}?status=upcoming`),status('Awaiting provider','بانتظار مقدم الخدمة',bookings.open.pending_provider,amber,`${ROUTES.bookings}?status=pending_provider`),status('Awaiting simulated payment','بانتظار الدفع التجريبي',bookings.open.pending_payment,amber,`${ROUTES.bookings}?status=pending_payment`),status('Provider on the way','مقدم الخدمة في الطريق',bookings.open.provider_on_the_way,blue,`${ROUTES.bookings}?status=provider_on_the_way`),status('Arrived','وصل مقدم الخدمة',bookings.open.arrived,blue,`${ROUTES.bookings}?status=arrived`),status('In progress','قيد التنفيذ',bookings.open.in_progress,'bg-chart-2',`${ROUTES.bookings}?status=in_progress`)]}/><p className="text-xs text-muted-foreground">{t('Last 7 days','آخر 7 أيام')}: {formatNumber(bookings.completedLast7Days)} {t('completed','مكتملة')} · {formatNumber(bookings.cancelledLast7Days)} {t('cancelled','ملغاة')}</p></Panel>}
      {staff&&role!=='admin'&&<Panel title={t('Staff','الموظفون')} href={ROUTES.staff}><strong className="text-2xl">{formatNumber(staff.total)}</strong><Distribution title={t('Staff accounts','حسابات الموظفين')} items={[status('Active','نشط',staff.active,green),status('Inactive','غير نشط',staff.total-staff.active,neutral)]}/></Panel>}
      {!services&&!balance&&!commission&&!bookings&&!staff&&<p className="text-sm text-muted-foreground">{t('No operational metrics available','لا توجد مؤشرات تشغيلية متاحة')}</p>}
    </div>}
  </section>
}
