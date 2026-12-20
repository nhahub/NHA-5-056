/**
 * src/features/services/components/QuestionBankDialog.tsx
 * ------------------------------------------------------------------
 * Reusable Question Bank browser, tag/category manager, and question picker.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import { Archive, CheckSquare, Plus, Search, Tag } from 'lucide-react';
import { toast } from 'sonner';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useAccess } from '@/hooks/useAccess';
import { useQuestionBank, useQuestionBankActions, useServiceCategories } from '../hooks/useServices';
import { localizedBilingualName, useAdminLocale } from '../i18n';
import type { OnlineQuestionType, QuestionBankEntry, QuestionBankWriteRequest } from '../types';

interface QuestionBankDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  mode?: 'manage' | 'pick';
  onPickQuestions?: (questions: QuestionBankEntry[]) => void;
}

export function QuestionBankDialog({
  open,
  onOpenChange,
  mode = 'manage',
  onPickQuestions,
}: QuestionBankDialogProps) {
  const { text: adminText } = useAdminTextLocale()

  const { locale, t } = useAdminLocale();
  const { role } = useAccess();
  const canEdit = role === 'owner' || role === 'super-admin';

  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [tagFilter, setTagFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [createOpen, setCreateOpen] = useState(false);

  // Create form state
  const [qType, setQType] = useState<OnlineQuestionType>('mcq');
  const [qCategoryId, setQCategoryId] = useState<string>('none');
  const [qTags, setQTags] = useState('');
  const [qTextEn, setQTextEn] = useState('');
  const [qTextAr, setQTextAr] = useState('');
  const [qPoints, setQPoints] = useState<number>(5);
  const [qOptions, setQOptions] = useState<{ textEn: string; textAr: string }[]>([
    { textEn: '', textAr: '' },
    { textEn: '', textAr: '' },
  ]);
  const [qCorrectIdx, setQCorrectIdx] = useState<number>(0);
  const [qCorrectIndices, setQCorrectIndices] = useState<number[]>([0]);
  const [qCorrectBool, setQCorrectBool] = useState<boolean>(true);
  const [qExplanationEn, setQExplanationEn] = useState('');
  const [qExplanationAr, setQExplanationAr] = useState('');

  const { categories } = useServiceCategories();
  const { questions, isLoading, refetch } = useQuestionBank({
    limit: 100,
    categoryId: categoryFilter !== 'all' ? categoryFilter : undefined,
    type: typeFilter !== 'all' ? (typeFilter as OnlineQuestionType) : undefined,
    tag: tagFilter.trim() || undefined,
    q: searchInput.trim() || undefined,
  });
  const actions = useQuestionBankActions();

  const togglePick = (id: string) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const handleConfirmPick = () => {
    const picked = questions.filter((q) => selectedIds.includes(q.id));
    if (!picked.length) {
      toast.error(t('Select at least one question to import', 'اختر سؤالاً واحداً على الأقل'));
      return;
    }
    onPickQuestions?.(picked);
    setSelectedIds([]);
    onOpenChange(false);
  };

  const handleCreate = async () => {
    if (!qTextEn.trim() && !qTextAr.trim()) {
      toast.error(t('Enter question text in English or Arabic', 'أدخل نص السؤال بالإنجليزية أو العربية'));
      return;
    }
    const tags = qTags
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);

    const payload: QuestionBankWriteRequest = {
      type: qType,
      text: (qTextEn || qTextAr).trim(),
      textEn: qTextEn.trim() || undefined,
      textAr: qTextAr.trim() || undefined,
      explanationEn: qExplanationEn.trim() || undefined,
      explanationAr: qExplanationAr.trim() || undefined,
      points: Number(qPoints) || 5,
      categoryId: qCategoryId !== 'none' ? qCategoryId : null,
      tags,
      ...(qType === 'mcq' || qType === 'multi_select'
        ? {
            options: qOptions.map((o) => ({
              text: (o.textEn || o.textAr).trim(),
              textEn: o.textEn.trim() || undefined,
              textAr: o.textAr.trim() || undefined,
            })),
          }
        : {}),
      ...(qType === 'mcq' ? { correctOptionIndex: qCorrectIdx } : {}),
      ...(qType === 'multi_select' ? { correctOptionIndices: qCorrectIndices } : {}),
      ...(qType === 'true_false' ? { correctBoolean: qCorrectBool } : {}),
    };

    const res = await actions.createQuestion(payload);
    if (res.success) {
      toast.success(t('Question added to bank', 'تم إضافة السؤال إلى البنك'));
      setCreateOpen(false);
      setQTextEn('');
      setQTextAr('');
      setQTags('');
      refetch();
    } else {
      toast.error(adminText(res.error));
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] max-w-4xl flex-col overflow-hidden p-0">
        <DialogHeader className="border-b px-6 py-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <DialogTitle>
                {mode === 'pick'
                  ? t('Import Questions from Bank', 'استيراد أسئلة من بنك الأسئلة')
                  : t('Reusable Question Bank', 'بنك الأسئلة القابلة لإعادة الاستخدام')}
              </DialogTitle>
              <DialogDescription className="mt-0.5 text-xs">
                {t(
                  'Imported questions copy an immutable snapshot into your exam so historical attempts never drift.',
                  'تُنسخ الأسئلة المستوردة كنسخة مستقلة داخل الامتحان للحفاظ على ثبات المحاولات السابقة.',
                )}
              </DialogDescription>
            </div>
            {canEdit && (
              <Button size="sm" onClick={() => setCreateOpen((prev) => !prev)}>
                <Plus className="me-1.5 h-3.5 w-3.5" />
                {createOpen ? t('Hide Form', 'إغلاق النموذج') : t('New Bank Question', 'سؤال جديد للبنك')}
              </Button>
            )}
          </div>
        </DialogHeader>

        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {createOpen && canEdit && (
            <div className="space-y-3 rounded-xl border bg-muted/20 p-4">
              <h4 className="text-sm font-semibold">{t('Create Bank Question', 'إضافة سؤال إلى البنك')}</h4>
              <div className="grid gap-3 sm:grid-cols-4">
                <div className="space-y-1">
                  <Label className="text-xs">{t('Type', 'النوع')}</Label>
                  <Select value={qType} onValueChange={(v) => setQType(v as OnlineQuestionType)}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mcq">{t('Single Choice (MCQ)', 'اختيار فردي')}</SelectItem>
                      <SelectItem value="multi_select">{t('Multiple Select', 'اختيار متعدد')}</SelectItem>
                      <SelectItem value="true_false">{t('True / False', 'صواب / خطأ')}</SelectItem>
                      <SelectItem value="short_answer">{t('Short Answer', 'إجابة قصيرة')}</SelectItem>
                      <SelectItem value="essay">{t('Essay', 'سؤال مقالي طويل')}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{t('Category', 'التصنيف')}</Label>
                  <Select value={qCategoryId} onValueChange={setQCategoryId}>
                    <SelectTrigger className="h-9"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">{t('General', 'عام')}</SelectItem>
                      {categories.map((c) => (
                        <SelectItem key={c.id} value={c.id}>{localizedBilingualName(c, locale)}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{t('Competency Tags (comma-separated)', 'وسوم المهارات')}</Label>
                  <Input
                    className="h-9"
                    value={qTags}
                    onChange={(e) => setQTags(e.target.value)}
                    placeholder="infection_control, triage"
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{t('Points', 'الدرجة')}</Label>
                  <Input
                    className="h-9"
                    type="number"
                    min={1}
                    max={100}
                    value={qPoints}
                    onChange={(e) => setQPoints(Number(e.target.value))}
                  />
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label className="text-xs">{t('Question Text (English)', 'نص السؤال (إنجليزي)')}</Label>
                  <Textarea rows={2} value={qTextEn} onChange={(e) => setQTextEn(e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">{t('Question Text (Arabic)', 'نص السؤال (عربي)')}</Label>
                  <Textarea rows={2} dir="rtl" value={qTextAr} onChange={(e) => setQTextAr(e.target.value)} />
                </div>
              </div>

              {(qType === 'mcq' || qType === 'multi_select') && (
                <div className="space-y-2">
                  <Label className="text-xs">{t('Options (Mark correct)', 'الخيارات (حدد الصحيح)')}</Label>
                  {qOptions.map((opt, oi) => {
                    const checked = qType === 'mcq' ? qCorrectIdx === oi : qCorrectIndices.includes(oi);
                    return (
                      <div key={oi} className="flex items-center gap-2">
                        <Checkbox
                          checked={checked}
                          onCheckedChange={() => {
                            if (qType === 'mcq') setQCorrectIdx(oi);
                            else {
                              setQCorrectIndices((prev) =>
                                prev.includes(oi) ? (prev.length > 1 ? prev.filter((i) => i !== oi) : prev) : [...prev, oi],
                              );
                            }
                          }}
                        />
                        <Input
                          value={opt.textEn}
                          onChange={(e) => {
                            const next = [...qOptions];
                            next[oi] = { ...next[oi], textEn: e.target.value };
                            setQOptions(next);
                          }}
                          placeholder={adminText("Option {p0} (EN)", {p0: String(oi + 1)})}
                        />
                        <Input
                          dir="rtl"
                          value={opt.textAr}
                          onChange={(e) => {
                            const next = [...qOptions];
                            next[oi] = { ...next[oi], textAr: e.target.value };
                            setQOptions(next);
                          }}
                          placeholder={`الخيار ${oi + 1} (AR)`}
                        />
                      </div>
                    );
                  })}
                  {qOptions.length < 6 && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setQOptions([...qOptions, { textEn: '', textAr: '' }])}
                    >
                      <Plus className="me-1 h-3.5 w-3.5" />
                      {t('Add Option', 'إضافة خيار')}
                    </Button>
                  )}
                </div>
              )}

              {qType === 'true_false' && (
                <div className="flex items-center gap-4 text-xs">
                  <Label>{t('Correct Answer:', 'الإجابة الصحيحة:')}</Label>
                  <label className="flex items-center gap-1.5">
                    <Checkbox checked={qCorrectBool === true} onCheckedChange={() => setQCorrectBool(true)} />
                    {t('True', 'صواب')}
                  </label>
                  <label className="flex items-center gap-1.5">
                    <Checkbox checked={qCorrectBool === false} onCheckedChange={() => setQCorrectBool(false)} />
                    {t('False', 'خطأ')}
                  </label>
                </div>
              )}

              <div className="grid gap-3 sm:grid-cols-2">
                <Input
                  value={qExplanationEn}
                  onChange={(e) => setQExplanationEn(e.target.value)}
                  placeholder={t('Explanation EN (optional)', 'تفسير الإجابة (إنجليزي)')}
                />
                <Input
                  dir="rtl"
                  value={qExplanationAr}
                  onChange={(e) => setQExplanationAr(e.target.value)}
                  placeholder={t('Explanation AR (optional)', 'تفسير الإجابة (عربي)')}
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setCreateOpen(false)}>
                  {t('Cancel', 'إلغاء')}
                </Button>
                <Button type="button" size="sm" onClick={handleCreate} disabled={actions.isLoading}>
                  {t('Save to Bank', 'حفظ في البنك')}
                </Button>
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="grid gap-2.5 sm:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={t('Search question or code...', 'بحث بالنص أو الكود...')}
                className="ps-9"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger><SelectValue placeholder={t('Category', 'التصنيف')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All Categories', 'كل التصنيفات')}</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>{localizedBilingualName(c, locale)}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={typeFilter} onValueChange={setTypeFilter}>
              <SelectTrigger><SelectValue placeholder={t('Question Type', 'النوع')} /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All Types', 'كل الأنواع')}</SelectItem>
                <SelectItem value="mcq">{t('Single Choice', 'اختيار فردي')}</SelectItem>
                <SelectItem value="multi_select">{t('Multiple Select', 'اختيار متعدد')}</SelectItem>
                <SelectItem value="true_false">{t('True / False', 'صواب / خطأ')}</SelectItem>
                <SelectItem value="short_answer">{t('Short Answer', 'إجابة قصيرة')}</SelectItem>
                <SelectItem value="essay">{t('Essay', 'مقالي')}</SelectItem>
              </SelectContent>
            </Select>
            <div className="relative">
              <Tag className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={tagFilter}
                onChange={(e) => setTagFilter(e.target.value)}
                placeholder={t('Filter by skill tag...', 'تصفية بوسم المهارة...')}
                className="ps-9"
              />
            </div>
          </div>

          {isLoading ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{t('Loading question bank...', 'جاري تحميل بنك الأسئلة...')}</p>
          ) : questions.length === 0 ? (
            <p className="rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
              {t('No bank questions match these filters.', 'لا توجد أسئلة في البنك مطابقة للبحث.')}
            </p>
          ) : (
            <div className="space-y-2">
              {questions.map((q) => {
                const picked = selectedIds.includes(q.id);
                return (
                  <div
                    key={q.id}
                    className={`flex items-start justify-between gap-3 rounded-lg border p-3 ${picked ? 'border-primary bg-primary/5' : ''}`}
                  >
                    <div className="flex items-start gap-3">
                      {mode === 'pick' && (
                        <Checkbox checked={picked} onCheckedChange={() => togglePick(q.id)} className="mt-1" />
                      )}
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {q.code && <Badge variant="outline" className="font-mono text-[11px]">{q.code}</Badge>}
                          <Badge variant="secondary" className="text-[11px]">{q.type}</Badge>
                          <Badge variant="outline" className="text-[11px]">{q.points}{" " + adminText("pts")}</Badge>
                          {q.category && (
                            <Badge variant="outline" className="text-[11px]">{localizedBilingualName(q.category, locale)}</Badge>
                          )}
                          {q.tags.map((tag) => (
                            <Badge key={tag} variant="outline" className="text-[10px]">#{tag}</Badge>
                          ))}
                        </div>
                        <p className="text-sm font-medium">{locale === 'ar' ? q.textAr || q.textEn || q.text : q.textEn || q.text}</p>
                        {q.textEn && q.textAr && (
                          <p className="text-xs text-muted-foreground">{locale === 'ar' ? q.textEn : q.textAr}</p>
                        )}
                      </div>
                    </div>
                    {canEdit && mode === 'manage' && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 shrink-0 text-muted-foreground"
                        title={t('Archive question', 'أرشفة السؤال')}
                        onClick={async () => {
                          const res = await actions.archiveQuestion(q.id);
                          if (res.success) toast.success(t('Archived', 'تمت الأرشفة'));
                          else toast.error(adminText(res.error));
                        }}
                      >
                        <Archive className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <DialogFooter className="border-t px-6 py-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            {t('Close', 'إغلاق')}
          </Button>
          {mode === 'pick' && (
            <Button onClick={handleConfirmPick} disabled={selectedIds.length === 0}>
              <CheckSquare className="me-1.5 h-4 w-4" />
              {t(`Insert Selected (${selectedIds.length})`, `إدراج المحدد (${selectedIds.length})`)}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
