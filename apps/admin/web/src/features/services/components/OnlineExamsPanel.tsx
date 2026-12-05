/**
 * src/features/services/components/OnlineExamsPanel.tsx
 * ------------------------------------------------------------------
 * Upgraded Admin Online Exams Management Tab Panel:
 * Real DB overview statistics cards, category/service/status/sort filters,
 * pagination, Question Bank management, Preview, Create/Edit, Publish, Archive.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import { Archive, BookOpen, Edit, Eye, Plus, RefreshCw, Search, Send } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Pagination } from '@/components/ui/pagination';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAccess } from '@/hooks/useAccess';
import { formatDateTime } from '@/lib/format';
import { useCatalogList, useOnlineExamActions, useOnlineExams, useServiceCategories } from '../hooks/useServices';
import { localizedBilingualName, useAdminLocale } from '../i18n';
import { OnlineExamBuilderDialog } from './OnlineExamBuilderDialog';
import { QuestionBankDialog } from './QuestionBankDialog';
import type { OnlineExamListParams } from '../types';

export function OnlineExamsPanel() {
  const { text: adminText } = useAdminTextLocale()

  const { locale, t } = useAdminLocale();
  const { role } = useAccess();
  const canEdit = role === 'owner' || role === 'super-admin';

  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [catalogFilter, setCatalogFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'updatedAt' | 'createdAt' | 'title'>('updatedAt');
  const [sortOrder, setSortOrder] = useState<'asc' | 'desc'>('desc');
  const [searchInput, setSearchInput] = useState('');
  const [appliedQ, setAppliedQ] = useState('');
  const [page, setPage] = useState(1);

  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingExamId, setEditingExamId] = useState<string | null>(null);
  const [previewOnly, setPreviewOnly] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);

  const { categories } = useServiceCategories();
  const { items: catalogServices } = useCatalogList({ limit: 100 });

  const queryParams: OnlineExamListParams = {
    page,
    limit: 20,
    status: (statusFilter as OnlineExamListParams['status']) || 'all',
    categoryId: categoryFilter !== 'all' ? categoryFilter : undefined,
    catalogId: catalogFilter !== 'all' ? catalogFilter : undefined,
    sortBy,
    sortOrder,
    q: appliedQ || undefined,
  };
  const { exams, summary, total, currentPage, isLoading, isFetching, refetch } = useOnlineExams(queryParams);
  const actions = useOnlineExamActions();

  const totalPages = Math.ceil(total / 20);

  const handlePublish = async (id: string) => {
    const res = await actions.publishExam(id);
    if (res.success) toast.success(t('Online exam published', 'تم نشر الامتحان الإلكتروني'));
    else toast.error(adminText(res.error));
  };

  const handleArchive = async (id: string) => {
    const res = await actions.archiveExam(id);
    if (res.success) toast.success(t('Online exam archived', 'تم أرشفة الامتحان الإلكتروني'));
    else toast.error(adminText(res.error));
  };

  return (
    <div className="space-y-4">
      {/* Real DB Overview Statistics */}
      {summary && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
          <button
            type="button"
            onClick={() => { setStatusFilter('all'); setPage(1); }}
            className={`rounded-xl border bg-card p-3.5 text-start transition-colors hover:bg-muted/50 ${statusFilter === 'all' ? 'ring-2 ring-primary' : ''}`}
          >
            <p className="text-xs font-medium text-muted-foreground">{t('Total Exams', 'إجمالي الامتحانات')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.totalExams}</p>
          </button>
          <button
            type="button"
            onClick={() => { setStatusFilter('published'); setPage(1); }}
            className={`rounded-xl border border-emerald-200 bg-card p-3.5 text-start transition-colors hover:bg-muted/50 dark:border-emerald-900/60 ${statusFilter === 'published' ? 'ring-2 ring-primary' : ''}`}
          >
            <p className="text-xs font-medium text-muted-foreground">{t('Published Exams', 'المنشورة')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.publishedExams}</p>
          </button>
          <button
            type="button"
            onClick={() => { setStatusFilter('draft'); setPage(1); }}
            className={`rounded-xl border border-amber-200 bg-card p-3.5 text-start transition-colors hover:bg-muted/50 dark:border-amber-900/60 ${statusFilter === 'draft' ? 'ring-2 ring-primary' : ''}`}
          >
            <p className="text-xs font-medium text-muted-foreground">{t('Draft Exams', 'المسودات')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.draftExams}</p>
          </button>
          <div className="rounded-xl border bg-card p-3.5 text-start">
            <p className="text-xs font-medium text-muted-foreground">{t('Assigned Exams', 'الامتحانات المعيّنة')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.assignedExams}</p>
          </div>
          <div className="rounded-xl border bg-card p-3.5 text-start">
            <p className="text-xs font-medium text-muted-foreground">{t('Total Attempts', 'إجمالي المحاولات')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.totalAttempts}</p>
          </div>
          <div className="rounded-xl border border-indigo-200 bg-card p-3.5 text-start dark:border-indigo-900/60">
            <p className="text-xs font-medium text-muted-foreground">{t('Awaiting Grading', 'بانتظار التصحيح')}</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">{summary.awaitingGrading}</p>
          </div>
        </div>
      )}

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
          <div>
            <CardTitle className="text-xl">{t('Online Exams', 'الامتحانات الإلكترونية')}</CardTitle>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {t(
                'Create, configure, publish, and link online exams to catalog services or assign them per application.',
                'إنشاء وإعداد ونشر الامتحانات الإلكترونية وربطها بخدمات الكتالوج أو تعيينها لطلبات محددة.',
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => setBankOpen(true)}>
              <BookOpen className="me-1.5 h-3.5 w-3.5" />
              {t('Question Bank', 'بنك الأسئلة')}
            </Button>
            <Button variant="outline" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={`me-1.5 h-3.5 w-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              {t('Refresh', 'تحديث')}
            </Button>
            {canEdit && (
              <Button
                size="sm"
                onClick={() => {
                  setEditingExamId(null);
                  setPreviewOnly(false);
                  setBuilderOpen(true);
                }}
              >
                <Plus className="me-1.5 h-4 w-4" />
                {t('Create Exam', 'إنشاء امتحان')}
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <form
            className="grid gap-2.5 md:grid-cols-2 lg:grid-cols-6"
            onSubmit={(e) => {
              e.preventDefault();
              setAppliedQ(searchInput.trim());
              setPage(1);
            }}
          >
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('Search exam title or code...', 'ابحث بعنوان أو كود الامتحان...')}
                className="ps-9"
              />
            </div>
            <Select value={categoryFilter} onValueChange={(v) => { setCategoryFilter(v); setPage(1); }}>
              <SelectTrigger><SelectValue placeholder={t('Category', 'التصنيف')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All Categories', 'كل التصنيفات')}</SelectItem>
                {categories.map((cat) => (
                  <SelectItem key={cat.id} value={cat.id}>{localizedBilingualName(cat, locale)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={catalogFilter} onValueChange={(v) => { setCatalogFilter(v); setPage(1); }}>
              <SelectTrigger><SelectValue placeholder={t('Service', 'الخدمة')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All Services', 'كل الخدمات')}</SelectItem>
                {catalogServices.map((svc) => (
                  <SelectItem key={svc.id} value={svc.id}>{localizedBilingualName(svc, locale)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={statusFilter} onValueChange={(v) => { setStatusFilter(v); setPage(1); }}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All Statuses', 'جميع الحالات')}</SelectItem>
                <SelectItem value="draft">{t('Draft', 'مسودة')}</SelectItem>
                <SelectItem value="published">{t('Published', 'منشور')}</SelectItem>
                <SelectItem value="archived">{t('Archived', 'مؤرشف')}</SelectItem>
              </SelectContent>
            </Select>
            <div className="flex gap-2">
              <Select
                value={`${sortBy}:${sortOrder}`}
                onValueChange={(v) => {
                  const [f, o] = v.split(':') as ['updatedAt' | 'createdAt' | 'title', 'asc' | 'desc'];
                  setSortBy(f);
                  setSortOrder(o);
                  setPage(1);
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="updatedAt:desc">{t('Recently Updated', 'الأحدث تعديلاً')}</SelectItem>
                  <SelectItem value="createdAt:desc">{t('Newest Created', 'الأحدث إنشاءً')}</SelectItem>
                  <SelectItem value="title:asc">{t('Title A–Z', 'العنوان أ–ي')}</SelectItem>
                </SelectContent>
              </Select>
              <Button type="submit">{t('Search', 'بحث')}</Button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-md border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('Exam Title', 'عنوان الامتحان')}</TableHead>
                  <TableHead>{t('Related Service', 'الخدمة المرتبطة')}</TableHead>
                  <TableHead>{t('Questions', 'الأسئلة')}</TableHead>
                  <TableHead>{t('Duration', 'المدة')}</TableHead>
                  <TableHead>{t('Passing Score', 'نسبة النجاح')}</TableHead>
                  <TableHead>{t('Attempts / Awaiting Grading', 'المحاولات / بانتظار التصحيح')}</TableHead>
                  <TableHead>{t('Status', 'الحالة')}</TableHead>
                  <TableHead>{t('Last Updated', 'آخر تحديث')}</TableHead>
                  <TableHead className="text-end">{t('Actions', 'إجراءات')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {isLoading ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-8 text-center">{t('Loading...', 'جاري التحميل...')}</TableCell>
                  </TableRow>
                ) : exams.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={9} className="py-8 text-center text-muted-foreground">
                      {t('No online exams yet.', 'لا توجد امتحانات إلكترونية بعد.')}
                    </TableCell>
                  </TableRow>
                ) : (
                  exams.map((exam) => (
                    <TableRow key={exam.id}>
                      <TableCell>
                        <div>
                          <p className="font-medium">
                            {locale === 'ar' ? exam.titleAr || exam.titleEn || exam.title : exam.titleEn || exam.title}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                            {exam.code && <span className="font-mono">{exam.code}</span>}
                            {exam.category && <span>· {localizedBilingualName(exam.category, locale)}</span>}
                            {(exam.assignedCount ?? 0) > 0 && (
                              <span>· {exam.assignedCount} {t('assigned', 'معيّن')}</span>
                            )}
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        {exam.catalog ? (
                          <div>
                            <p className="text-sm">{localizedBilingualName(exam.catalog, locale)}</p>
                            <p className="font-mono text-xs text-muted-foreground">{exam.catalog.code}</p>
                          </div>
                        ) : (
                          <span className="text-xs text-muted-foreground">{t('General / Unlinked', 'عام')}</span>
                        )}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {exam.questionsCount} {exam.totalPoints ? adminText("({p0} pts)", {p0: String(exam.totalPoints)}) : ''}
                      </TableCell>
                      <TableCell className="tabular-nums">{exam.durationMinutes}{" " + adminText("min")}</TableCell>
                      <TableCell className="tabular-nums">{exam.passingScore}%</TableCell>
                      <TableCell className="tabular-nums">
                        {exam.attemptsCount ?? 0}
                        {(exam.pendingGradingCount ?? 0) > 0 && (
                          <Badge variant="warning" className="ms-1.5 text-[11px]">
                            {exam.pendingGradingCount} {t('pending', 'تحتاج تصحيح')}
                          </Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <Badge variant={exam.status === 'published' ? 'success' : exam.status === 'archived' ? 'outline' : 'secondary'}>
                          {adminText(exam.status)}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {exam.updatedAt ? formatDateTime(exam.updatedAt) : '—'}
                      </TableCell>
                      <TableCell className="text-end">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            title={t('Preview Exam', 'معاينة')}
                            onClick={() => {
                              setEditingExamId(exam.id);
                              setPreviewOnly(true);
                              setBuilderOpen(true);
                            }}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => {
                              setEditingExamId(exam.id);
                              setPreviewOnly(!canEdit);
                              setBuilderOpen(true);
                            }}
                          >
                            {canEdit ? <Edit className="me-1 h-3.5 w-3.5" /> : <Eye className="me-1 h-3.5 w-3.5" />}
                            {canEdit ? t('Edit', 'تعديل') : t('View', 'عرض')}
                          </Button>
                          {canEdit && exam.status === 'draft' && (
                            <Button
                              size="sm"
                              variant="secondary"
                              disabled={actions.isLoading || exam.questionsCount === 0}
                              onClick={() => handlePublish(exam.id)}
                            >
                              <Send className="me-1 h-3.5 w-3.5" />
                              {t('Publish', 'نشر')}
                            </Button>
                          )}
                          {canEdit && exam.status !== 'archived' && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-8 w-8 text-muted-foreground"
                              title={t('Archive', 'أرشفة')}
                              disabled={actions.isLoading}
                              onClick={() => handleArchive(exam.id)}
                            >
                              <Archive className="h-4 w-4" />
                            </Button>
                          )}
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

      <Dialog open={builderOpen} onOpenChange={setBuilderOpen}>
        <DialogContent className="max-w-5xl p-0">
          {builderOpen && (
            <OnlineExamBuilderDialog
              examId={editingExamId}
              readOnly={previewOnly || !canEdit}
              initialPreview={previewOnly}
              onClose={() => setBuilderOpen(false)}
              onSaved={() => refetch()}
            />
          )}
        </DialogContent>
      </Dialog>

      <QuestionBankDialog open={bankOpen} onOpenChange={setBankOpen} mode="manage" />
    </div>
  );
}
