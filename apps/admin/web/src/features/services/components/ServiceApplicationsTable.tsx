import { useAccess } from '@/hooks/useAccess';
/**
 * src/features/services/components/ServiceApplicationsTable.tsx
 * ------------------------------------------------------------------
 * Phase 3.2 — V3 Service Applications Management UI:
 * overview statistics cards from authoritative backend counts, full
 * multi-dimensional filters, sorting, search (by Application ID / Provider /
 * Service), pagination, and one-click navigation into the Review Workspace.
 */

'use client';

import { useState, useCallback } from 'react';
import { Link } from 'react-router';
import {
  ArrowUpDown,
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Eye,
  FileCheck2,
  FilterX,
  Inbox,
  RefreshCw,
  Search,
  ShieldAlert,
} from 'lucide-react';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDateTime, getInitials } from '@/lib/format';
import { queryErrorMessage } from '@/lib/queryError';
import { useProfessions } from '@/features/professions/hooks/useProfessions';
import {
  useCatalogList,
  useServiceCategories,
  getApplicationStatusBadgeClass,
  getExamResultBadgeClass,
  getExamStatusBadgeClass,
} from '../hooks/useServices';
import {
  ASSESSMENT_STATUS_TEXT,
  ASSESSMENT_TYPE_TEXT,
  SERVICE_APPLICATION_STATUS_TEXT,
  localizedBilingualName,
  localizeMap,
  useAdminLocale,
} from '../i18n';
import { ServiceStatusBadge } from './ServiceStatusBadge';
import { getApplicationStatusIcon } from './serviceStatusIcons';
import type {
  ApplicationAssessmentStatus,
  ServiceApplicationDocStatusFilter,
  ServiceApplicationListItem,
  ServiceApplicationListParams,
  ServiceApplicationStatus,
  ServiceApplicationSummary,
} from '../types';

interface ServiceApplicationsTableProps {
  applications: ServiceApplicationListItem[];
  summary: ServiceApplicationSummary | null;
  currentPage: number;
  total: number;
  isLoading: boolean;
  isFetching?: boolean;
  isError?: boolean;
  error?: unknown;
  initialFilters: ServiceApplicationListParams;
  onFilterChange: (filters: ServiceApplicationListParams) => void;
  onPageChange: (page: number) => void;
  onRefresh?: () => void;
  onOpenApplication?: (id: string) => void;
}

const ALL_STATUSES: (ServiceApplicationStatus | 'open' | 'all')[] = [
  'open',
  'all',
  'submitted',
  'under_review',
  'action_required',
  'resubmitted_pending_review',
  'assessment_pending',
  'assessment_scheduled',
  'assessment_in_progress',
  'approved',
  'failed',
  'rejected',
  'revoked',
];

const DOC_STATUSES: { value: ServiceApplicationDocStatusFilter; en: string; ar: string }[] = [
  { value: 'all', en: 'All Document States', ar: 'كل حالات المستندات' },
  { value: 'pending', en: 'Pending Review', ar: 'بانتظار مراجعة المستندات' },
  { value: 'resubmitted', en: 'Resubmitted — Pending Review', ar: 'مستندات بديلة للمراجعة' },
  { value: 'rejected', en: 'Rejected / Replacement Required', ar: 'مرفوض — مطلوب استبدال' },
  { value: 'missing', en: 'Missing Documents', ar: 'مستندات ناقصة' },
  { value: 'accepted', en: 'All Mandatory Accepted', ar: 'كل الإلزامي مقبول' },
];

const ASSESSMENT_STATUSES: (ApplicationAssessmentStatus | 'all')[] = [
  'all',
  'not_required',
  'pending',
  'scheduled',
  'in_progress',
  'completed',
];

export function ServiceApplicationsTable({
  applications,
  summary,
  currentPage,
  total,
  isLoading,
  isFetching = false,
  isError = false,
  error,
  initialFilters,
  onFilterChange,
  onPageChange,
  onRefresh,
  onOpenApplication,
}: ServiceApplicationsTableProps) {
  const { locale, t } = useAdminLocale();
  const { professions } = useProfessions('all');
  const canCatalog=useAccess().hasPermission('services');
  const { categories } = useServiceCategories('all',canCatalog);
  const { items: catalogServices } = useCatalogList({ limit: 100 },canCatalog);

  const [q, setQ] = useState(initialFilters.q || '');
  const [statusFilter, setStatusFilter] = useState<string>(initialFilters.status || 'open');
  const [docStatusFilter, setDocStatusFilter] = useState<ServiceApplicationDocStatusFilter>(
    initialFilters.docStatus || 'all',
  );
  const [professionFilter, setProfessionFilter] = useState<string>(initialFilters.professionId || 'all');
  const [categoryFilter, setCategoryFilter] = useState<string>(initialFilters.categoryId || 'all');
  const [catalogFilter, setCatalogFilter] = useState<string>(initialFilters.catalogId || 'all');
  const [assessmentStatusFilter, setAssessmentStatusFilter] = useState<string>(
    initialFilters.assessmentStatus || 'all',
  );
  const [fromDate, setFromDate] = useState(initialFilters.from || '');
  const [toDate, setToDate] = useState(initialFilters.to || '');
  const [sortBy, setSortBy] = useState<'requestedAt' | 'updatedAt' | 'status'>(
    initialFilters.sortBy || 'requestedAt',
  );
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>(initialFilters.sortOrder || 'desc');

  const applyFilters = useCallback(
    (overrides?: Partial<ServiceApplicationListParams>) => {
      onFilterChange({
        status: ((overrides?.status ?? statusFilter) || 'open') as ServiceApplicationListParams['status'],
        docStatus:
          (overrides?.docStatus ?? docStatusFilter) !== 'all'
            ? (overrides?.docStatus ?? docStatusFilter)
            : undefined,
        professionId: professionFilter !== 'all' ? professionFilter : undefined,
        categoryId: categoryFilter !== 'all' ? categoryFilter : undefined,
        catalogId: catalogFilter !== 'all' ? catalogFilter : undefined,
        assessmentStatus:
          assessmentStatusFilter !== 'all'
            ? (assessmentStatusFilter as ApplicationAssessmentStatus)
            : undefined,
        from: fromDate || undefined,
        to: toDate || undefined,
        sortBy: overrides?.sortBy ?? sortBy,
        sortOrder: overrides?.sortOrder ?? sortOrder,
        q: q.trim() || undefined,
        page: 1,
      });
    },
    [
      onFilterChange,
      statusFilter,
      docStatusFilter,
      professionFilter,
      categoryFilter,
      catalogFilter,
      assessmentStatusFilter,
      fromDate,
      toDate,
      sortBy,
      sortOrder,
      q,
    ],
  );

  const handleReset = useCallback(() => {
    setQ('');
    setStatusFilter('open');
    setDocStatusFilter('all');
    setProfessionFilter('all');
    setCategoryFilter('all');
    setCatalogFilter('all');
    setAssessmentStatusFilter('all');
    setFromDate('');
    setToDate('');
    setSortBy('requestedAt');
    setSortOrder('asc');
    onFilterChange({ status: 'open', page: 1 });
  }, [onFilterChange]);

  const handleSummaryCardClick = useCallback(
    (nextStatus: ServiceApplicationListParams['status']) => {
      setStatusFilter(nextStatus || 'open');
      applyFilters({ status: nextStatus });
    },
    [applyFilters],
  );

  const statCards = summary
    ? [
        {
          key: 'total',
          status: 'all' as const,
          label: t('Total Applications', 'إجمالي الطلبات'),
          value: summary.total,
          tone: 'border-border',
        },
        {
          key: 'submitted',
          status: 'submitted' as const,
          label: t('New', 'جديد'),
          value: summary.submitted,
          tone: 'border-amber-200 dark:border-amber-900/60',
        },
        {
          key: 'under_review',
          status: 'under_review' as const,
          label: t('Under Review', 'قيد المراجعة'),
          value: summary.under_review,
          tone: 'border-indigo-200 dark:border-indigo-900/60',
        },
        {
          key: 'action_required',
          status: 'action_required' as const,
          label: t('Action Required', 'مطلوب إجراء'),
          value: summary.action_required ?? summary.requirements_incomplete,
          tone: 'border-orange-200 dark:border-orange-900/60',
        },
        {
          key: 'resubmitted',
          status: 'resubmitted_pending_review' as const,
          label: t('Resubmitted', 'أُعيد إرساله'),
          value: summary.resubmitted_pending_review ?? 0,
          tone: 'border-purple-200 dark:border-purple-900/60',
        },
        {
          key: 'assessment',
          status: 'assessment_pending' as const,
          label: t('Practical Queue', 'التقييم العملي'),
          value: summary.assessment_pending + summary.assessment_scheduled + summary.assessment_in_progress,
          tone: 'border-blue-200 dark:border-blue-900/60',
        },
        {
          key: 'approved',
          status: 'approved' as const,
          label: t('Approved', 'معتمد'),
          value: summary.approved,
          tone: 'border-green-200 dark:border-green-900/60',
        },
        {
          key: 'failed',
          status: 'failed' as const,
          label: t('Failed', 'لم يجتز'),
          value: summary.failed,
          tone: 'border-red-200 dark:border-red-900/60',
        },
      ]
    : [];

  const totalPages = Math.ceil(total / 20);

  return (
    <div className="space-y-4">
      {/* Overview Statistics */}
      {statCards.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          {statCards.map((card) => {
            const active = statusFilter === card.status;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => handleSummaryCardClick(card.status)}
                className={`rounded-xl border bg-card p-3.5 text-start transition-colors hover:bg-muted/50 ${card.tone} ${
                  active ? 'ring-2 ring-primary' : ''
                }`}
              >
                <p className="text-xs font-medium text-muted-foreground">{card.label}</p>
                <p className="mt-1 text-2xl font-bold tabular-nums">{card.value}</p>
              </button>
            );
          })}
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 space-y-0 pb-3">
          <div>
            <CardTitle className="text-xl">{t('Service Applications', 'طلبات اعتماد الخدمات')}</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t(
                'Review provider qualifications, service documents, practical assessments, and online exam results independently per service.',
                'مراجعة مؤهلات مقدم الخدمة ومستندات الخدمة والتقييمات العملية والاختبارات الإلكترونية بشكل مستقل لكل خدمة.',
              )}
            </p>
          </div>
          {onRefresh && (
            <Button variant="outline" size="sm" onClick={onRefresh} disabled={isFetching}>
              <RefreshCw className={`me-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
              {t('Refresh', 'تحديث')}
            </Button>
          )}
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Filters */}
          <form
            className="grid gap-3 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6"
            onSubmit={(e) => {
              e.preventDefault();
              applyFilters();
            }}
          >
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('Search ID, provider name, or service...', 'ابحث برقم الطلب أو اسم المقدم أو الخدمة...')}
                className="ps-9"
              />
            </div>

            <Select value={statusFilter} onValueChange={setStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder={t('Status', 'الحالة')} />
              </SelectTrigger>
              <SelectContent>
                {ALL_STATUSES.map((s) => (
                  <SelectItem key={s} value={s}>
                    {s === 'open'
                      ? t('Open Queue', 'الطلبات المفتوحة')
                      : s === 'all'
                        ? t('All Statuses', 'جميع الحالات')
                        : localizeMap(SERVICE_APPLICATION_STATUS_TEXT, s, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select
              value={docStatusFilter}
              onValueChange={(v) => setDocStatusFilter(v as ServiceApplicationDocStatusFilter)}
            >
              <SelectTrigger>
                <SelectValue placeholder={t('Documents', 'المستندات')} />
              </SelectTrigger>
              <SelectContent>
                {DOC_STATUSES.map((d) => (
                  <SelectItem key={d.value} value={d.value}>
                    {locale === 'ar' ? d.ar : d.en}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={professionFilter} onValueChange={setProfessionFilter}>
              <SelectTrigger>
                <SelectValue placeholder={t('Provider Type', 'التخصص')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All Provider Types', 'جميع التخصصات')}</SelectItem>
                {professions.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {localizedBilingualName(p, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={categoryFilter} onValueChange={setCategoryFilter} disabled={!canCatalog}>
              <SelectTrigger>
                <SelectValue placeholder={t('Category', 'التصنيف')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All Categories', 'جميع التصنيفات')}</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {localizedBilingualName(c, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={catalogFilter} onValueChange={setCatalogFilter} disabled={!canCatalog}>
              <SelectTrigger>
                <SelectValue placeholder={t('Service', 'الخدمة')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All Services', 'جميع الخدمات')}</SelectItem>
                {catalogServices.map((svc) => (
                  <SelectItem key={svc.id} value={svc.id}>
                    {localizedBilingualName(svc, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={assessmentStatusFilter} onValueChange={setAssessmentStatusFilter}>
              <SelectTrigger>
                <SelectValue placeholder={t('Assessment Status', 'حالة التقييم')} />
              </SelectTrigger>
              <SelectContent>
                {ASSESSMENT_STATUSES.map((st) => (
                  <SelectItem key={st} value={st}>
                    {st === 'all'
                      ? t('All Assessment States', 'كل حالات التقييم')
                      : localizeMap(ASSESSMENT_STATUS_TEXT, st, locale)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              aria-label={t('Submitted from date', 'من تاريخ')}
              title={t('Submitted from', 'من تاريخ')}
            />
            <Input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              aria-label={t('Submitted to date', 'إلى تاريخ')}
              title={t('Submitted to', 'إلى تاريخ')}
            />

            <Select value={sortBy} onValueChange={(v) => setSortBy(v as 'requestedAt' | 'updatedAt' | 'status')}>
              <SelectTrigger>
                <ArrowUpDown className="me-1.5 h-3.5 w-3.5 text-muted-foreground" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="requestedAt">{t('Sort: Submission Date', 'ترتيب: تاريخ التقديم')}</SelectItem>
                <SelectItem value="updatedAt">{t('Sort: Last Updated', 'ترتيب: آخر تحديث')}</SelectItem>
                <SelectItem value="status">{t('Sort: Status', 'ترتيب: الحالة')}</SelectItem>
              </SelectContent>
            </Select>

            <Select value={sortOrder} onValueChange={(v) => setSortOrder(v as 'asc' | 'desc')}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="asc">{t('Oldest / Ascending', 'الأقدم / تصاعدي')}</SelectItem>
                <SelectItem value="desc">{t('Newest / Descending', 'الأحدث / تنازلي')}</SelectItem>
              </SelectContent>
            </Select>

            <div className="flex items-center gap-2">
              <Button type="submit" className="flex-1">
                {t('Apply', 'تطبيق')}
              </Button>
              <Button type="button" variant="outline" size="icon" onClick={handleReset} title={t('Reset filters', 'إعادة ضبط')}>
                <FilterX className="h-4 w-4" />
              </Button>
            </div>
          </form>

          {isError && (
            <Alert variant="destructive">
              <AlertDescription>{queryErrorMessage(error, t('Failed to load service applications', 'فشل تحميل طلبات الخدمات'))}</AlertDescription>
            </Alert>
          )}

          {/* Table */}
          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('Application ID', 'رقم الطلب')}</TableHead>
                  <TableHead>{t('Provider', 'مقدم الخدمة')}</TableHead>
                  <TableHead>{t('Provider Type', 'التخصص')}</TableHead>
                  <TableHead>{t('Service', 'الخدمة')}</TableHead>
                  <TableHead>{t('Category', 'التصنيف')}</TableHead>
                  <TableHead>{t('Submitted At', 'تاريخ التقديم')}</TableHead>
                  <TableHead>{t('Documents', 'المستندات')}</TableHead>
                  <TableHead>{t('Assessment', 'التقييم')}</TableHead>
                  <TableHead>{t('Status', 'الحالة')}</TableHead>
                  <TableHead className="text-end">{t('Actions', 'إجراءات')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <TableRow key={idx}>
                      <TableCell colSpan={10}>
                        <Skeleton className="h-10 w-full" />
                      </TableCell>
                    </TableRow>
                  ))
                ) : applications.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="py-12 text-center">
                      <div className="flex flex-col items-center justify-center gap-2 text-muted-foreground">
                        <Inbox className="h-8 w-8 opacity-60" />
                        <p className="text-sm font-medium">{t('No service applications match these filters', 'لا توجد طلبات مطابقة للبحث')}</p>
                        <Button variant="outline" size="sm" onClick={handleReset}>
                          {t('Reset Filters', 'عرض الكل')}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ) : (
                  applications.map((item) => {
                    const docs = item.documentsSummary;
                    const detailHref = `/services/applications/${item.id}`;
                    return (
                      <TableRow
                        key={item.id}
                        className="cursor-pointer hover:bg-muted/40"
                        onClick={() => onOpenApplication?.(item.id)}
                      >
                        <TableCell className="font-mono text-xs text-muted-foreground" title={item.id}>
                          #{item.id.slice(-8)}
                        </TableCell>

                        <TableCell>
                          {item.provider ? (
                            <div className="flex items-center gap-2.5">
                              {item.provider.photoUrl ? (
                                <img
                                  src={item.provider.photoUrl}
                                  alt={item.provider.fullName}
                                  className="h-8 w-8 rounded-full object-cover"
                                />
                              ) : (
                                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                                  {getInitials(item.provider.fullName)}
                                </span>
                              )}
                              <div className="min-w-0">
                                <p className="truncate font-medium">{item.provider.fullName}</p>
                                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                  {item.provider.isApproved ? (
                                    <span className="inline-flex items-center gap-0.5 text-green-600 dark:text-green-400">
                                      <CheckCircle2 className="h-3 w-3" /> {t('Verified', 'موثق')}
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-0.5 text-amber-600">
                                      <ShieldAlert className="h-3 w-3" /> {t('Unverified', 'غير موثق')}
                                    </span>
                                  )}
                                  {item.provider.yearsOfExperience != null && (
                                    <span>· {item.provider.yearsOfExperience} {t("years", "سنوات")}</span>
                                  )}
                                </div>
                              </div>
                            </div>
                          ) : (
                            '—'
                          )}
                        </TableCell>

                        <TableCell>
                          {item.provider?.profession ? (
                            <Badge variant="outline">
                              {localizedBilingualName(item.provider.profession, locale)}
                            </Badge>
                          ) : (
                            '—'
                          )}
                        </TableCell>

                        <TableCell>
                          {item.service ? (
                            <div>
                              <p className="font-medium">{localizedBilingualName(item.service, locale)}</p>
                              <p className="font-mono text-xs text-muted-foreground">{item.service.code}</p>
                            </div>
                          ) : (
                            '—'
                          )}
                        </TableCell>

                        <TableCell className="text-sm text-muted-foreground">
                          {item.category ? localizedBilingualName(item.category, locale) : '—'}
                        </TableCell>

                        <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                          {item.requestedAt ? formatDateTime(item.requestedAt) : '—'}
                        </TableCell>

                        <TableCell>
                          {docs.total === 0 ? (
                            <Badge variant="outline" className="text-xs">
                              {t('None required', 'لا يتطلب مستندات')}
                            </Badge>
                          ) : (
                            <div className="inline-flex items-center gap-1.5 text-xs">
                              <FileCheck2 className="h-3.5 w-3.5 text-muted-foreground" />
                              <span className="font-medium tabular-nums">
                                {docs.approved}/{docs.total}
                              </span>
                              {docs.rejected > 0 ? (
                                <Badge variant="destructive" className="text-[11px]">
                                  {docs.rejected} {t('rejected', 'مرفوض')}
                                </Badge>
                              ) : docs.missing > 0 ? (
                                <Badge variant="outline" className="text-[11px] text-amber-600">
                                  {docs.missing} {t('missing', 'ناقص')}
                                </Badge>
                              ) : docs.pending > 0 ? (
                                <Badge variant="secondary" className="text-[11px]">
                                  {docs.pending} {t('pending', 'قيد المراجعة')}
                                </Badge>
                              ) : (
                                <Badge variant="success" className="text-[11px]">
                                  {t('Complete', 'مكتمل')}
                                </Badge>
                              )}
                            </div>
                          )}
                        </TableCell>

                        <TableCell>
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-1">
                              <Badge variant="outline" className="text-xs">
                                <ClipboardCheck className="me-1 h-3 w-3" />
                                {localizeMap(ASSESSMENT_TYPE_TEXT, item.assessment.type, locale)}
                              </Badge>
                              {item.assessment.status && (
                                <ServiceStatusBadge
                                  label={localizeMap(ASSESSMENT_STATUS_TEXT, item.assessment.status, locale)}
                                  className={getExamStatusBadgeClass(item.assessment.status)}
                                />
                              )}
                              {item.assessment.result && item.assessment.result !== 'pending' && (
                                <ServiceStatusBadge
                                  variant="outline"
                                  label={
                                    item.assessment.scorePercent != null
                                      ? `${item.assessment.result.toUpperCase()} (${item.assessment.scorePercent}%)`
                                      : item.assessment.result.toUpperCase()
                                  }
                                  className={getExamResultBadgeClass(item.assessment.result)}
                                />
                              )}
                            </div>
                            {item.assessment.scheduledAt && (
                              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Calendar className="h-3 w-3" />
                                {formatDateTime(item.assessment.scheduledAt)}
                              </p>
                            )}
                          </div>
                        </TableCell>

                        <TableCell>
                          <ServiceStatusBadge
                            label={localizeMap(SERVICE_APPLICATION_STATUS_TEXT, item.status, locale)}
                            className={getApplicationStatusBadgeClass(item.status)}
                            icon={getApplicationStatusIcon(item.status)}
                          />
                        </TableCell>

                        <TableCell className="text-end" onClick={(e) => e.stopPropagation()}>
                          <Button variant="outline" size="sm" asChild>
                            <Link to={detailHref}>
                              <Eye className="me-1.5 h-3.5 w-3.5" />
                              {item.status === 'submitted'
                                ? t('Start Review', 'بدء المراجعة')
                                : item.status === 'assessment_pending'
                                  ? t('Schedule', 'تحديد موعد')
                                  : ['assessment_scheduled', 'assessment_in_progress'].includes(item.status)
                                    ? t('Assess', 'تقييم')
                                    : t('Review', 'مراجعة')}
                            </Link>
                          </Button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
              <span className="text-sm text-muted-foreground">
                {t(`Page ${currentPage} of ${totalPages} — ${total} applications`, `صفحة ${currentPage} من ${totalPages} — ${total} طلب`)}
              </span>
              <Pagination
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={onPageChange}
                showFirstLast
                showPrevNext
                ariaLabel={t('Service applications pagination', 'تصفح صفحات طلبات الخدمات')}
              />
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
