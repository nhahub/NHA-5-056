/**
 * src/features/services/components/ExamAttemptsPanel.tsx
 * ------------------------------------------------------------------
 * Grade Attempts & Previous Attempts List UI (v3):
 * Supports search, status/exam filtering, pagination, Grade/Release, and Retakes.
 */

'use client';

import { useState } from 'react';
import { Link } from 'react-router';
import { CheckCircle2, ClipboardCheck, Eye, RefreshCw, RotateCcw, Search } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { formatDateTime } from '@/lib/format';
import {
  useExamAttemptActions,
  useExamAttemptsList,
  useOnlineExams,
  useServiceApplicationActions,
} from '../hooks/useServices';
import { ATTEMPT_STATUS_TEXT, localizedBilingualName, localizeMap, useAdminLocale } from '../i18n';
import type { ExamAttemptListParams } from '../types';

interface ExamAttemptsPanelProps {
  mode?: 'grading' | 'previous';
}

export function ExamAttemptsPanel({ mode = 'grading' }: ExamAttemptsPanelProps) {
  const { locale, t, text: adminText } = useAdminLocale();
  const [statusFilter, setStatusFilter] = useState<string>(mode === 'grading' ? 'submitted' : 'all');
  const [examFilter, setExamFilter] = useState<string>('all');
  const [searchInput, setSearchInput] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [page, setPage] = useState(1);

  const { exams } = useOnlineExams({ status: 'all', limit: 100 });
  const { attempts, summary, total, currentPage, isLoading, isFetching, refetch } = useExamAttemptsList({
    page,
    limit: 20,
    mode,
    status: (statusFilter as ExamAttemptListParams['status']) || (mode === 'grading' ? 'submitted' : 'all'),
    examId: examFilter !== 'all' ? examFilter : undefined,
    q: appliedQ || undefined,
  });
  const attemptActions = useExamAttemptActions();
  const appActions = useServiceApplicationActions();

  const totalPages = Math.ceil(total / 20);

  const handleRelease = async (attemptId: string) => {
    const res = await attemptActions.releaseAttempt(attemptId);
    if (res.success) toast.success(t('Result released to provider', 'تم إعلان النتيجة لمقدم الخدمة'));
    else toast.error(adminText(res.error));
  };

  const handleQuickRetake = async (serviceAccessId: string) => {
    const res = await appActions.allowRetake(serviceAccessId, {});
    if (res.success) toast.success(t('Retake authorized', 'تم السماح بإعادة المحاولة'));
    else toast.error(adminText(res.error));
  };

  return (
    <div className="space-y-4">
      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <div className="rounded-xl border border-amber-200 bg-card p-3.5 dark:border-amber-900/60">
            <p className="text-xs font-medium text-muted-foreground">{t('Awaiting Grading', 'بانتظار التصحيح')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.awaitingGrading}</p>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-card p-3.5 dark:border-indigo-900/60">
            <p className="text-xs font-medium text-muted-foreground">{t('Pending Release', 'بانتظار الإعلان')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.pendingRelease}</p>
          </div>
          <div className="rounded-xl border bg-card p-3.5">
            <p className="text-xs font-medium text-muted-foreground">{t('Graded Attempts', 'محاولات مُصححة')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.graded}</p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-card p-3.5 dark:border-emerald-900/60">
            <p className="text-xs font-medium text-muted-foreground">{t('Passed', 'ناجح')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.passed}</p>
          </div>
          <div className="rounded-xl border border-rose-200 bg-card p-3.5 dark:border-rose-900/60">
            <p className="text-xs font-medium text-muted-foreground">{t('Failed', 'راسب')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.failed}</p>
          </div>
          <div className="rounded-xl border bg-card p-3.5">
            <p className="text-xs font-medium text-muted-foreground">{t('In Progress', 'قيد الإجابة')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.inProgress}</p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
          <div>
            <CardTitle className="text-xl">
              {mode === 'grading'
                ? t('Grade Attempts', 'تصحيح المحاولات')
                : t('Previous Attempts & Retakes', 'المحاولات السابقة وإعادة التقييم')}
            </CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {mode === 'grading'
                ? t(
                    'Review submitted answers, grade manual short-answer and essay responses, and release pending results.',
                    'مراجعة الإجابات المرسلة وتصحيح الأسئلة المقالية وإعلان النتائج المعلقة.',
                  )
                : t(
                    'Inspect completed and historical examination attempts and authorize retakes when permitted.',
                    'عرض سجل المحاولات السابقة والنتائج وإدارة السماح بإعادة الامتحان.',
                  )}
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
            <RefreshCw className={`me-1.5 h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
            {t('Refresh', 'تحديث')}
          </Button>
        </CardHeader>

        <CardContent className="space-y-4">
          <form
            className="flex flex-wrap gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedQ(searchInput.trim());
              setPage(1);
            }}
          >
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('Search provider, service, exam, or ID...', 'بحث بمقدم الخدمة أو الخدمة أو الامتحان...')}
                className="ps-9"
              />
            </div>

            {mode === 'grading' && (
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                <SelectTrigger className="w-[190px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="submitted">{t('Awaiting Grading', 'بانتظار التصحيح')}</SelectItem>
                  <SelectItem value="graded">{t('Graded', 'تم التصحيح')}</SelectItem>
                  <SelectItem value="all">{t('All Grading Queue', 'كل طابور التصحيح')}</SelectItem>
                </SelectContent>
              </Select>
            )}

            {mode === 'previous' && (
              <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
                <SelectTrigger className="w-[190px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">{t('All Past Attempts', 'كل المحاولات السابقة')}</SelectItem>
                  <SelectItem value="graded">{t('Graded', 'تم التصحيح')}</SelectItem>
                  <SelectItem value="expired">{t('Expired', 'منتهي الوقت')}</SelectItem>
                </SelectContent>
              </Select>
            )}

            <Select value={examFilter} onValueChange={(v) => { setExamFilter(v); setPage(1); }}>
              <SelectTrigger className="w-[240px]"><SelectValue placeholder={t('Filter by exam', 'تصفية حسب الامتحان')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All Exams', 'كل الامتحانات')}</SelectItem>
                {exams.map((ex) => (
                  <SelectItem key={ex.id} value={ex.id}>{ex.title}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="submit">{t('Apply', 'تطبيق')}</Button>
          </form>

          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('Attempt ID', 'رقم المحاولة')}</TableHead>
                  <TableHead>{t('Provider', 'مقدم الخدمة')}</TableHead>
                  <TableHead>{t('Exam Name', 'اسم الامتحان')}</TableHead>
                  <TableHead>{t('Related Service', 'الخدمة المرتبطة')}</TableHead>
                  <TableHead>{t('Application', 'طلب الخدمة')}</TableHead>
                  <TableHead>{t('#', 'رقم')}</TableHead>
                  <TableHead>{t('Started / Submitted', 'البدء والتسليم')}</TableHead>
                  <TableHead>{t('Score / Passing', 'الدرجة / النجاح')}</TableHead>
                  <TableHead>{t('Status', 'الحالة')}</TableHead>
                  <TableHead className="text-end">{t('Actions', 'إجراءات')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={10} className="py-8 text-center">{t('Loading...', 'جاري التحميل...')}</TableCell>
                  </TableRow>
                ) : attempts.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={10} className="py-8 text-center text-muted-foreground">
                      {t('No exam attempts match these filters.', 'لا توجد محاولات مطابقة.')}
                    </TableCell>
                  </TableRow>
                ) : (
                  attempts.map((att) => (
                    <TableRow key={att.id}>
                      <TableCell className="font-mono text-xs text-muted-foreground">#{att.id.slice(-8)}</TableCell>
                      <TableCell className="font-medium">{att.provider?.fullName || '—'}</TableCell>
                      <TableCell>
                        <p className="font-medium">{att.exam?.title || '—'}</p>
                        {att.exam?.code && <p className="font-mono text-xs text-muted-foreground">{att.exam.code}</p>}
                      </TableCell>
                      <TableCell>{att.service ? localizedBilingualName(att.service, locale) : '—'}</TableCell>
                      <TableCell>
                        <Link
                          to={`/services/applications/${att.serviceAccessId}`}
                          className="font-mono text-xs text-primary hover:underline"
                        >
                          #{att.serviceAccessId.slice(-8)}
                        </Link>
                      </TableCell>
                      <TableCell className="tabular-nums">#{att.attemptNumber}</TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        <div>{formatDateTime(att.startedAt)}</div>
                        {att.submittedAt && <div>→ {formatDateTime(att.submittedAt)}</div>}
                      </TableCell>
                      <TableCell>
                        {att.scorePercent != null ? (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-medium tabular-nums">
                              {att.scorePercent}% / {att.exam?.passingScore ?? '—'}%
                            </span>
                            <Badge variant={att.passed ? 'success' : 'destructive'}>
                              {att.passed ? t('Passed', 'ناجح') : t('Failed', 'راسب')}
                            </Badge>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">— / {att.exam?.passingScore ?? '—'}%</span>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex flex-col gap-1">
                          <Badge variant={att.status === 'submitted' ? 'warning' : att.status === 'graded' ? 'success' : 'outline'}>
                            {localizeMap(ATTEMPT_STATUS_TEXT, att.status, locale)}
                          </Badge>
                          {att.status === 'graded' && att.resultsReleased === false && (
                            <Badge variant="outline" className="text-[10px]">
                              {t('Pending Release', 'بانتظار الإعلان')}
                            </Badge>
                          )}
                        </div>
                      </TableCell>
                      <TableCell className="text-end">
                        <div className="flex items-center justify-end gap-1">
                          {att.status === 'graded' && att.resultsReleased === false && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={attemptActions.isLoading}
                              onClick={() => handleRelease(att.id)}
                            >
                              <CheckCircle2 className="me-1 h-3.5 w-3.5" />
                              {t('Release', 'إعلان')}
                            </Button>
                          )}
                          {mode === 'previous' && att.applicationStatus === 'failed' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={appActions.isLoading}
                              onClick={() => handleQuickRetake(att.serviceAccessId)}
                            >
                              <RotateCcw className="me-1 h-3.5 w-3.5" />
                              {t('Retake', 'إعادة')}
                            </Button>
                          )}
                          <Button variant={att.status === 'submitted' ? 'default' : 'outline'} size="sm" asChild>
                            <Link to={`/services/attempts/${att.id}`}>
                              {att.status === 'submitted' ? (
                                <>
                                  <ClipboardCheck className="me-1.5 h-3.5 w-3.5" />
                                  {t('Grade', 'تصحيح')}
                                </>
                              ) : (
                                <>
                                  <Eye className="me-1.5 h-3.5 w-3.5" />
                                  {t('Review', 'مراجعة')}
                                </>
                              )}
                            </Link>
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {totalPages > 1 && (
            <Pagination currentPage={currentPage} totalPages={totalPages} onPageChange={setPage} />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
