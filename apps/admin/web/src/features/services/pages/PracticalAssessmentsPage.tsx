/**
 * src/features/services/pages/PracticalAssessmentsPage.tsx
 * ------------------------------------------------------------------
 * Dedicated child page under Services (`/services/practical-assessments`)
 * organizing Practical Assessments across 3 actionable workflow tabs:
 *   - Needs Scheduling (`assessment_pending`)
 *   - Scheduled (`assessment_scheduled` / `assessment_in_progress`)
 *   - Completed (`approved` / `failed` with recorded result)
 */

'use client';

import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Globe,
  Laptop,
  MapPin,
  RefreshCw,
  Search,
  XCircle,
} from 'lucide-react';
import { PageHeader } from '@/components/layout/PageHeader';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAccess } from '@/hooks/useAccess';
import { formatDate, formatDateTime } from '@/lib/format';
import { ROUTES } from '@/routes/paths';
import { ServiceStatusBadge } from '../components/ServiceStatusBadge';
import { getApplicationStatusIcon } from '../components/serviceStatusIcons';
import { getApplicationStatusBadgeClass, useServiceApplicationsList } from '../hooks/useServices';
import { SERVICE_APPLICATION_STATUS_TEXT, localizedBilingualName, localizeMap, useAdminLocale } from '../i18n';

type AssessmentQueueTab = 'needs_scheduling' | 'scheduled' | 'completed';

export function PracticalAssessmentsPage() {
  const { hasPermission } = useAccess();
  const canView = hasPermission('services');
  const navigate = useNavigate();
  const { locale, toggleLocale, t } = useAdminLocale();
  const [activeTab, setActiveTab] = useState<AssessmentQueueTab>('needs_scheduling');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const query = useServiceApplicationsList({
    status: activeTab,
    page,
    q: search.trim() || undefined,
  });

  if (!canView) {
    return (
      <div className="py-12 text-center text-muted-foreground">
        {t("You don't have permission to manage practical assessments.", 'ليست لديك صلاحية إدارة التقييمات العملية.')}
      </div>
    );
  }

  const summary = query.summary;
  const needsCount = summary?.needs_scheduling ?? summary?.assessment_pending ?? 0;
  const scheduledCount = summary?.scheduled ?? ((summary?.assessment_scheduled ?? 0) + (summary?.assessment_in_progress ?? 0));
  const completedCount = summary?.completed ?? ((summary?.approved ?? 0) + (summary?.failed ?? 0));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title={t('Practical Assessments', 'التقييمات العملية')}
          description={t(
            'Schedule online or on-site practical assessments after mandatory documents are approved, reschedule upcoming slots, and record Passed/Failed results.',
            'جدولة التقييمات العملية أونلاين أو حضورياً بعد اعتماد المستندات، إعادة الجدولة، وتسجيل نتائج النجاح أو الرسوب.',
          )}
        />
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => query.refetch()} disabled={query.isFetching}>
            <RefreshCw className={`me-1.5 h-3.5 w-3.5 ${query.isFetching ? 'animate-spin' : ''}`} />
            {t('Refresh', 'تحديث')}
          </Button>
          <Button variant="outline" size="sm" onClick={toggleLocale}>
            <Globe className="me-1.5 h-3.5 w-3.5" />
            {locale === 'ar' ? 'English' : 'العربية'}
          </Button>
        </div>
      </div>

      {/* Queue Summary KPIs */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Card className={activeTab === 'needs_scheduling' ? 'border-primary/40 bg-primary/5' : ''}>
          <CardContent className="flex items-center justify-between pt-5">
            <div>
              <p className="text-xs text-muted-foreground">{t('Needs Scheduling', 'بانتظار تحديد موعد')}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{needsCount}</p>
            </div>
            <Calendar className="h-6 w-6 text-indigo-500" />
          </CardContent>
        </Card>
        <Card className={activeTab === 'scheduled' ? 'border-primary/40 bg-primary/5' : ''}>
          <CardContent className="flex items-center justify-between pt-5">
            <div>
              <p className="text-xs text-muted-foreground">{t('Scheduled Appointments', 'مواعيد مجدولة')}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{scheduledCount}</p>
            </div>
            <CalendarClock className="h-6 w-6 text-blue-500" />
          </CardContent>
        </Card>
        <Card className={activeTab === 'completed' ? 'border-primary/40 bg-primary/5' : ''}>
          <CardContent className="flex items-center justify-between pt-5">
            <div>
              <p className="text-xs text-muted-foreground">{t('Completed Assessments', 'تقييمات مكتملة')}</p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{completedCount}</p>
            </div>
            <ClipboardCheck className="h-6 w-6 text-emerald-600" />
          </CardContent>
        </Card>
      </div>

      {/* Tabs & Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          value={activeTab}
          onValueChange={(v) => {
            setActiveTab(v as AssessmentQueueTab);
            setPage(1);
          }}
        >
          <TabsList>
            <TabsTrigger value="needs_scheduling" className="gap-1.5">
              {t('Needs Scheduling', 'بانتظار الجدولة')}
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">{needsCount}</Badge>
            </TabsTrigger>
            <TabsTrigger value="scheduled" className="gap-1.5">
              {t('Scheduled', 'مجدول')}
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">{scheduledCount}</Badge>
            </TabsTrigger>
            <TabsTrigger value="completed" className="gap-1.5">
              {t('Completed', 'مكتمل')}
              <Badge variant="secondary" className="px-1.5 py-0 text-[10px]">{completedCount}</Badge>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute start-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder={t('Search provider, service, or ID...', 'ابحث بمقدم الخدمة أو الخدمة أو الرقم...')}
            className="ps-9"
          />
        </div>
      </div>

      {/* Table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/40 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 text-start">{t('Application', 'الطلب')}</th>
                  <th className="px-4 py-3 text-start">{t('Provider', 'مقدم الخدمة')}</th>
                  <th className="px-4 py-3 text-start">{t('Service', 'الخدمة')}</th>
                  <th className="px-4 py-3 text-start">{t('Appointment', 'الموعد والتنفيذ')}</th>
                  <th className="px-4 py-3 text-start">{t('Status / Result', 'الحالة / النتيجة')}</th>
                  <th className="px-4 py-3 text-end">{t('Action', 'الإجراء')}</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {query.isLoading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                      {t('Loading practical assessments...', 'جاري تحميل التقييمات العملية...')}
                    </td>
                  </tr>
                ) : query.applications.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-muted-foreground">
                      {t('No practical assessment records in this tab.', 'لا توجد تقييمات عملية في هذا القسم.')}
                    </td>
                  </tr>
                ) : (
                  query.applications.map((item) => {
                    const StatusIcon = getApplicationStatusIcon(item.status);
                    const appShort = item.id.slice(-6).toUpperCase();
                    const examType = item.assessment?.examType;
                    return (
                      <tr key={item.id} className="hover:bg-muted/30">
                        <td className="px-4 py-3 font-mono text-xs text-muted-foreground">
                          <Link to={ROUTES.serviceApplication(item.id)} className="font-semibold text-primary hover:underline">
                            #{appShort}
                          </Link>
                          <div className="mt-0.5 text-[11px]">{formatDate(item.requestedAt)}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">{item.provider?.fullName || t('Unknown', 'غير معروف')}</div>
                          <div className="text-xs text-muted-foreground">
                            {localizedBilingualName(item.provider?.profession, locale) || '—'}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-medium">{localizedBilingualName(item.service, locale) || '—'}</div>
                          <div className="text-xs text-muted-foreground">{item.service?.code}</div>
                        </td>
                        <td className="px-4 py-3">
                          {item.assessment?.scheduledAt ? (
                            <div className="space-y-0.5 text-xs">
                              <div className="flex items-center gap-1.5 font-medium">
                                {examType === 'online' ? (
                                  <Laptop className="h-3.5 w-3.5 text-blue-600" />
                                ) : (
                                  <MapPin className="h-3.5 w-3.5 text-amber-600" />
                                )}
                                <span>{formatDateTime(item.assessment.scheduledAt)}</span>
                              </div>
                              <div className="text-muted-foreground">
                                {examType === 'online'
                                  ? item.assessment.meetingPlatform || t('Online Session', 'جلسة أونلاين')
                                  : item.assessment.locationName || item.assessment.location || t('On-site Center', 'مقر التقييم')}
                              </div>
                            </div>
                          ) : (
                            <span className="text-xs text-amber-600 dark:text-amber-400">
                              {t('Awaiting schedule', 'بانتظار تحديد الموعد')}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <ServiceStatusBadge
                              label={localizeMap(SERVICE_APPLICATION_STATUS_TEXT, item.status, locale)}
                              className={getApplicationStatusBadgeClass(item.status)}
                              icon={StatusIcon}
                            />
                            {item.assessment?.result === 'passed' && (
                              <Badge className="gap-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-300">
                                <CheckCircle2 className="h-3 w-3" />
                                {t('Passed', 'ناجح')}
                              </Badge>
                            )}
                            {item.assessment?.result === 'failed' && (
                              <Badge className="gap-1 bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-300">
                                <XCircle className="h-3 w-3" />
                                {t('Failed', 'راسب')}
                              </Badge>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-end">
                          <Button
                            size="sm"
                            variant={activeTab === 'completed' ? 'outline' : 'default'}
                            onClick={() => navigate(ROUTES.serviceApplication(item.id))}
                          >
                            {activeTab === 'needs_scheduling'
                              ? t('Schedule', 'تحديد موعد')
                              : activeTab === 'scheduled'
                                ? t('Manage / Grade', 'إدارة وتقييم')
                                : t('View', 'عرض')}
                            <ExternalLink className="ms-1.5 h-3.5 w-3.5" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          {query.total > 20 && (
            <div className="flex items-center justify-between border-t px-4 py-3 text-xs text-muted-foreground">
              <span>
                {t('Showing', 'عرض')} {query.applications.length} {t('of', 'من')} {query.total}
              </span>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  {t('Previous', 'السابق')}
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={page * 20 >= query.total}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {t('Next', 'التالي')}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
