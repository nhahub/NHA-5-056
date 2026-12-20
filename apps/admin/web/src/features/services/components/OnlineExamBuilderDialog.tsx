/**
 * src/features/services/components/OnlineExamBuilderDialog.tsx
 * ------------------------------------------------------------------
 * Complete Online Exam Authoring & Preview Modal (v3):
 * Bilingual EN/AR config, all 5 question types (MCQ, Multi-Select,
 * True/False, Short Answer, Essay), Randomization, Show-Results Policy,
 * Africa/Cairo Timezone, Reusable Question Bank Import/Save, and Lock Enforcement.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import { ArrowDown, ArrowUp, BookOpen, BookmarkPlus, Eye, Loader2, Plus, Send, Trash2 } from 'lucide-react';
import { toast } from 'sonner';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import { Textarea } from '@/components/ui/textarea';
import {
  useCatalogList,
  useOnlineExamActions,
  useOnlineExamDetail,
  useQuestionBankActions,
  useServiceCategories,
} from '../hooks/useServices';
import { localizedBilingualName, useAdminLocale } from '../i18n';
import { QuestionBankDialog } from './QuestionBankDialog';
import type {
  OnlineExamDetail,
  OnlineExamQuestion,
  OnlineExamWriteRequest,
  OnlineQuestionType,
  QuestionBankEntry,
  ShowResultsPolicy,
} from '../types';

interface OnlineExamBuilderDialogProps {
  examId: string | null; // null = create new
  readOnly?: boolean;
  initialPreview?: boolean;
  onClose: () => void;
  onSaved?: () => void;
}

interface OptionDraft {
  id?: string;
  textEn: string;
  textAr: string;
}

interface QuestionDraft {
  localId: string;
  id?: string;
  type: OnlineQuestionType;
  textEn: string;
  textAr: string;
  explanationEn: string;
  explanationAr: string;
  isRequired: boolean;
  bankQuestionId?: string | null;
  points: number;
  options: OptionDraft[];
  correctOptionIndex: number;
  correctOptionIndices: number[];
  correctBoolean: boolean;
}

let qSeq = 0;
const nextLocalId = () => `q-${++qSeq}`;

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function emptyQuestion(type: OnlineQuestionType = 'mcq'): QuestionDraft {
  return {
    localId: nextLocalId(),
    type,
    textEn: '',
    textAr: '',
    explanationEn: '',
    explanationAr: '',
    isRequired: true,
    points: type === 'essay' ? 10 : 5,
    options: type === 'mcq' || type === 'multi_select' ? [{ textEn: '', textAr: '' }, { textEn: '', textAr: '' }] : [],
    correctOptionIndex: 0,
    correctOptionIndices: [0],
    correctBoolean: true,
  };
}

function toDraft(q: OnlineExamQuestion): QuestionDraft {
  const opts = q.options?.length
    ? q.options.map((o) => ({ id: o.id, textEn: o.textEn || o.text || '', textAr: o.textAr || '' }))
    : [{ textEn: '', textAr: '' }, { textEn: '', textAr: '' }];
  return {
    localId: nextLocalId(),
    id: q.id,
    type: q.type,
    textEn: q.textEn || q.text || '',
    textAr: q.textAr || '',
    explanationEn: q.explanationEn || '',
    explanationAr: q.explanationAr || '',
    isRequired: q.isRequired !== false,
    bankQuestionId: q.bankQuestionId || null,
    points: q.points,
    options: opts,
    correctOptionIndex: q.correctOptionIndex ?? 0,
    correctOptionIndices: q.correctOptionIndices?.length ? q.correctOptionIndices : [0],
    correctBoolean: q.correctBoolean ?? true,
  };
}

export function OnlineExamBuilderDialog({
  examId,
  readOnly = false,
  initialPreview = false,
  onClose,
  onSaved,
}: OnlineExamBuilderDialogProps) {
  const { t } = useAdminLocale();
  const { exam, isLoading } = useOnlineExamDetail(examId);

  if (examId && isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 p-12 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        {t('Loading online exam...', 'جاري تحميل الامتحان...')}
      </div>
    );
  }

  return (
    <OnlineExamBuilderForm
      key={exam?.id ?? 'new'}
      examId={examId}
      exam={exam}
      readOnly={readOnly}
      initialPreview={initialPreview}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function OnlineExamBuilderForm({
  examId,
  exam,
  readOnly,
  initialPreview = false,
  onClose,
  onSaved,
}: OnlineExamBuilderDialogProps & { exam: OnlineExamDetail | null }) {
  const { text: adminText } = useAdminTextLocale()

  const { locale, t } = useAdminLocale();
  const { items: catalogServices } = useCatalogList({ limit: 100 });
  const { categories } = useServiceCategories();
  const actions = useOnlineExamActions();
  const bankActions = useQuestionBankActions();

  const [titleEn, setTitleEn] = useState(exam?.titleEn || exam?.title || '');
  const [titleAr, setTitleAr] = useState(exam?.titleAr || '');
  const [descriptionEn, setDescriptionEn] = useState(exam?.descriptionEn || '');
  const [descriptionAr, setDescriptionAr] = useState(exam?.descriptionAr || '');
  const [categoryId, setCategoryId] = useState<string>(exam?.categoryId || 'none');
  const [catalogId, setCatalogId] = useState<string>(exam?.catalogId || 'none');
  const [instructionsEn, setInstructionsEn] = useState(exam?.instructionsEn || exam?.instructions || '');
  const [instructionsAr, setInstructionsAr] = useState(exam?.instructionsAr || '');
  const [durationMinutes, setDurationMinutes] = useState<number>(exam?.durationMinutes || 30);
  const [passingScore, setPassingScore] = useState<number>(exam?.passingScore || 70);
  const [maxAttempts, setMaxAttempts] = useState<number>(exam?.maxAttempts || 2);
  const [randomizeQuestions, setRandomizeQuestions] = useState<boolean>(exam?.randomizeQuestions === true);
  const [randomizeAnswers, setRandomizeAnswers] = useState<boolean>(exam?.randomizeAnswers === true);
  const [showResultsPolicy, setShowResultsPolicy] = useState<ShowResultsPolicy>(exam?.showResultsPolicy || 'immediate');
  const [showCorrectAnswers, setShowCorrectAnswers] = useState<boolean>(exam?.showCorrectAnswersAfterGrading === true);
  const [timezone, setTimezone] = useState<string>(exam?.timezone || 'Africa/Cairo');
  const [startAt, setStartAt] = useState(toDatetimeLocalValue(exam?.startAt));
  const [endAt, setEndAt] = useState(toDatetimeLocalValue(exam?.endAt));
  const [questions, setQuestions] = useState<QuestionDraft[]>(
    exam ? (exam.questions?.length ? exam.questions.map(toDraft) : []) : [emptyQuestion('mcq')],
  );
  const [previewMode, setPreviewMode] = useState(initialPreview);
  const [bankPickerOpen, setBankPickerOpen] = useState(false);

  const isPublished = exam?.status === 'published';
  const isArchived = exam?.status === 'archived';
  const structureLocked = Boolean(readOnly || isPublished || isArchived);
  const totalMarks = questions.reduce((sum, q) => sum + (Number(q.points) || 0), 0);

  const validateDraft = (): string | null => {
    const resolvedTitle = (titleEn || titleAr).trim();
    if (resolvedTitle.length < 3 || resolvedTitle.length > 150) {
      return t('Enter an exam title (3 to 150 characters).', 'عنوان الامتحان يجب أن يكون بين 3 و150 حرفاً.');
    }
    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 300) {
      return t('Duration must be between 5 and 300 minutes.', 'مدة الامتحان يجب أن تكون بين 5 و300 دقيقة.');
    }
    if (!Number.isInteger(passingScore) || passingScore < 1 || passingScore > 100) {
      return t('Passing score must be between 1% and 100%.', 'نسبة النجاح يجب أن تكون بين 1% و100%.');
    }
    if (!Number.isInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 10) {
      return t('Max attempts must be between 1 and 10.', 'أقصى عدد محاولات بين 1 و10.');
    }
    if (startAt && endAt && new Date(startAt) >= new Date(endAt)) {
      return t('Window close time must be after open time.', 'تاريخ الإغلاق يجب أن يكون بعد تاريخ الإتاحة.');
    }
    for (let i = 0; i < questions.length; i += 1) {
      const q = questions[i];
      const qText = (q.textEn || q.textAr).trim();
      if (qText.length < 3) {
        return t(`Question #${i + 1} text must be at least 3 characters.`, `نص السؤال رقم ${i + 1} يجب ألا يقل عن 3 أحرف.`);
      }
      if (!q.points || q.points < 1 || q.points > 100) {
        return t(`Question #${i + 1} points must be between 1 and 100.`, `درجة السؤال رقم ${i + 1} يجب أن تكون بين 1 و100.`);
      }
      if (q.type === 'mcq' || q.type === 'multi_select') {
        if (q.options.length < 2 || q.options.some((o) => !(o.textEn || o.textAr).trim())) {
          return t(`Question #${i + 1} needs at least 2 non-empty options.`, `السؤال رقم ${i + 1} يتطلب خيارين غير فارغين على الأقل.`);
        }
        if (q.type === 'mcq' && (q.correctOptionIndex < 0 || q.correctOptionIndex >= q.options.length)) {
          return t(`Select the correct option for question #${i + 1}.`, `حدد الإجابة الصحيحة للسؤال رقم ${i + 1}.`);
        }
        if (q.type === 'multi_select' && q.correctOptionIndices.length < 1) {
          return t(`Select at least one correct option for question #${i + 1}.`, `اختر إجابة صحيحة واحدة على الأقل للسؤال رقم ${i + 1}.`);
        }
      }
    }
    return null;
  };

  const buildPayload = (): OnlineExamWriteRequest => ({
    title: (titleEn || titleAr).trim(),
    titleEn: titleEn.trim() || undefined,
    titleAr: titleAr.trim() || undefined,
    descriptionEn: descriptionEn.trim() || undefined,
    descriptionAr: descriptionAr.trim() || undefined,
    categoryId: categoryId !== 'none' ? categoryId : null,
    catalogId: catalogId !== 'none' ? catalogId : null,
    instructions: (instructionsEn || instructionsAr).trim() || undefined,
    instructionsEn: instructionsEn.trim() || undefined,
    instructionsAr: instructionsAr.trim() || undefined,
    durationMinutes: Number(durationMinutes),
    passingScore: Number(passingScore),
    maxAttempts: Number(maxAttempts),
    randomizeQuestions,
    randomizeAnswers,
    showResultsPolicy,
    showCorrectAnswersAfterGrading: showCorrectAnswers,
    timezone,
    startAt: startAt ? new Date(startAt).toISOString() : null,
    endAt: endAt ? new Date(endAt).toISOString() : null,
    questions: questions.map((q) => ({
      ...(q.id ? { id: q.id } : {}),
      ...(q.bankQuestionId ? { bankQuestionId: q.bankQuestionId } : {}),
      type: q.type,
      text: (q.textEn || q.textAr).trim(),
      textEn: q.textEn.trim() || undefined,
      textAr: q.textAr.trim() || undefined,
      explanationEn: q.explanationEn.trim() || undefined,
      explanationAr: q.explanationAr.trim() || undefined,
      isRequired: q.isRequired,
      points: Number(q.points),
      ...(q.type === 'mcq' || q.type === 'multi_select'
        ? {
            options: q.options.map((o) => ({
              ...(o.id ? { id: o.id } : {}),
              text: (o.textEn || o.textAr).trim(),
              textEn: o.textEn.trim() || undefined,
              textAr: o.textAr.trim() || undefined,
            })),
          }
        : {}),
      ...(q.type === 'mcq' ? { correctOptionIndex: q.correctOptionIndex } : {}),
      ...(q.type === 'multi_select' ? { correctOptionIndices: q.correctOptionIndices } : {}),
      ...(q.type === 'true_false' ? { correctBoolean: q.correctBoolean } : {}),
    })),
  });

  const handleSave = async (andPublish = false) => {
    if (readOnly || isArchived) return;
    if (andPublish && questions.length === 0) {
      toast.error(t('Add at least one question before publishing.', 'أضف سؤالاً واحداً على الأقل قبل النشر.'));
      return;
    }
    const err = validateDraft();
    if (err) {
      toast.error(err);
      return;
    }

    if (isPublished && examId) {
      const res = await actions.updateExam(examId, {
        title: (titleEn || titleAr).trim(),
        titleEn: titleEn.trim() || undefined,
        titleAr: titleAr.trim() || undefined,
        descriptionEn: descriptionEn.trim() || undefined,
        descriptionAr: descriptionAr.trim() || undefined,
        categoryId: categoryId !== 'none' ? categoryId : null,
        instructions: (instructionsEn || instructionsAr).trim() || undefined,
        instructionsEn: instructionsEn.trim() || undefined,
        instructionsAr: instructionsAr.trim() || undefined,
        showCorrectAnswersAfterGrading: showCorrectAnswers,
        timezone,
        startAt: startAt ? new Date(startAt).toISOString() : null,
        endAt: endAt ? new Date(endAt).toISOString() : null,
      });
      if (res.success) {
        toast.success(t('Published exam details updated', 'تم تحديث بيانات الامتحان المنشور'));
        onSaved?.();
        onClose();
      } else {
        toast.error(adminText(res.error));
      }
      return;
    }

    const payload = buildPayload();
    const res = examId ? await actions.updateExam(examId, payload) : await actions.createExam(payload);
    if (!res.success) {
      toast.error(adminText(res.error));
      return;
    }
    if (andPublish && res.exam.status === 'draft') {
      const pubRes = await actions.publishExam(res.exam.id);
      if (!pubRes.success) {
        toast.error(pubRes.error);
        onSaved?.();
        return;
      }
      toast.success(t('Online exam saved and published!', 'تم حفظ الامتحان ونشره بنجاح!'));
    } else {
      toast.success(t('Online exam saved as draft', 'تم حفظ الامتحان كمسودة'));
    }
    onSaved?.();
    onClose();
  };

  const handleSaveQuestionToBank = async (q: QuestionDraft) => {
    const text = (q.textEn || q.textAr).trim();
    if (text.length < 3) {
      toast.error(t('Enter question text before saving to bank.', 'أدخل نص السؤال قبل حفظه في البنك.'));
      return;
    }
    const res = await bankActions.createQuestion({
      type: q.type,
      text,
      textEn: q.textEn.trim() || undefined,
      textAr: q.textAr.trim() || undefined,
      explanationEn: q.explanationEn.trim() || undefined,
      explanationAr: q.explanationAr.trim() || undefined,
      isRequired: q.isRequired,
      points: Number(q.points) || 5,
      categoryId: categoryId !== 'none' ? categoryId : null,
      ...(q.type === 'mcq' || q.type === 'multi_select'
        ? {
            options: q.options.map((o) => ({
              text: (o.textEn || o.textAr).trim(),
              textEn: o.textEn.trim() || undefined,
              textAr: o.textAr.trim() || undefined,
            })),
          }
        : {}),
      ...(q.type === 'mcq' ? { correctOptionIndex: q.correctOptionIndex } : {}),
      ...(q.type === 'multi_select' ? { correctOptionIndices: q.correctOptionIndices } : {}),
      ...(q.type === 'true_false' ? { correctBoolean: q.correctBoolean } : {}),
    });
    if (res.success) toast.success(t('Question saved to bank', 'تم حفظ السؤال في بنك الأسئلة'));
    else toast.error(adminText(res.error));
  };

  const handleInsertFromBank = (picked: QuestionBankEntry[]) => {
    const copies = picked.map((entry) =>
      toDraft({
        ...entry,
        id: undefined, // independent snapshot copy
        bankQuestionId: entry.id,
        options: (entry.options || []).map((o) => ({ text: o.text, textEn: o.textEn, textAr: o.textAr })),
      }),
    );
    setQuestions((prev) => [...prev, ...copies]);
    toast.success(t(`Imported ${copies.length} questions from bank`, `تم استيراد ${copies.length} أسئلة`));
  };

  const moveQuestion = (idx: number, dir: -1 | 1) => {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= questions.length) return;
    const copy = [...questions];
    [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
    setQuestions(copy);
  };

  const updateQ = (idx: number, patch: Partial<QuestionDraft>) => {
    const copy = [...questions];
    copy[idx] = { ...copy[idx], ...patch };
    setQuestions(copy);
  };

  return (
    <div className="flex max-h-[90vh] flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-6 py-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-semibold">
              {examId ? t('Edit Online Exam', 'تعديل الامتحان الإلكتروني') : t('Create Online Exam', 'إنشاء امتحان إلكتروني')}
            </h2>
            {exam?.code && <Badge variant="outline" className="font-mono">{exam.code}</Badge>}
            {exam && (
              <Badge variant={exam.status === 'published' ? 'success' : exam.status === 'archived' ? 'outline' : 'secondary'}>
                {adminText(exam.status)}
              </Badge>
            )}
          </div>
          <p className="text-xs text-muted-foreground">
            {questions.length} {t('questions', 'أسئلة')} · {totalMarks} {t('total marks', 'إجمالي الدرجات')} ·{' '}
            {t(`Pass threshold: ${passingScore}%`, `نسبة النجاح: ${passingScore}%`)} · {timezone}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" onClick={() => setPreviewMode((p) => !p)}>
            <Eye className="me-1.5 h-3.5 w-3.5" />
            {previewMode ? t('Back to Editor', 'العودة للمحرر') : t('Provider Preview', 'معاينة مقدم الخدمة')}
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={onClose}>
            {t('Close', 'إغلاق')}
          </Button>
        </div>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto p-6">
        {isPublished && (
          <Alert>
            <AlertDescription className="text-xs">
              {t(
                'This exam is published. Questions, duration, passing score, max attempts, randomization, result policy, and linked service are locked so provider attempts remain consistent. You may edit titles, descriptions, instructions, category, explanations visibility, and schedule window.',
                'هذا الامتحان منشور. الأسئلة والمدة ونسبة النجاح وعدد المحاولات والترتيب العشوائي والخدمة المرتبطة مقفلة للحفاظ على سلامة المحاولات السابقة.',
              )}
            </AlertDescription>
          </Alert>
        )}

        {previewMode ? (
          <div className="space-y-4">
            <div className="rounded-xl border bg-muted/30 p-4">
              <h3 className="text-lg font-semibold">
                {locale === 'ar' ? titleAr || titleEn || 'بدون عنوان' : titleEn || titleAr || 'Untitled Exam'}
              </h3>
              {(descriptionEn || descriptionAr) && (
                <p className="mt-1 text-sm text-muted-foreground">{locale === 'ar' ? descriptionAr || descriptionEn : descriptionEn || descriptionAr}</p>
              )}
              {(instructionsEn || instructionsAr) && (
                <p className="mt-2 whitespace-pre-wrap text-sm">{locale === 'ar' ? instructionsAr || instructionsEn : instructionsEn || instructionsAr}</p>
              )}
              <p className="mt-2 text-xs text-muted-foreground">
                {durationMinutes} {t('min', 'دقيقة')} · {passingScore}% {t('to pass', 'للنجاح')} · {totalMarks} {t('pts', 'درجة')}
              </p>
            </div>
            {questions.map((q, idx) => (
              <div key={q.localId} className="space-y-2 rounded-lg border p-4">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>{adminText("Q")}{idx + 1} · {q.type.toUpperCase()} {q.isRequired ? '*' : ''}</span>
                  <span>{q.points}{" " + adminText("pts")}</span>
                </div>
                <p className="font-medium">{locale === 'ar' ? q.textAr || q.textEn : q.textEn || q.textAr}</p>
                {(q.type === 'mcq' || q.type === 'multi_select') && (
                  <ul className="space-y-1.5 ps-2 text-sm">
                    {q.options.map((opt, oi) => (
                      <li key={oi} className="flex items-center gap-2">
                        <span className={`h-3.5 w-3.5 border border-muted-foreground ${q.type === 'multi_select' ? 'rounded-sm' : 'rounded-full'}`} />
                        <span>{locale === 'ar' ? opt.textAr || opt.textEn : opt.textEn || opt.textAr}</span>
                      </li>
                    ))}
                  </ul>
                )}
                {q.type === 'true_false' && (
                  <div className="flex gap-4 text-sm">
                    <span>○ {t('True', 'صواب')}</span>
                    <span>○ {t('False', 'خطأ')}</span>
                  </div>
                )}
                {(q.type === 'short_answer' || q.type === 'essay') && (
                  <div className="rounded border border-dashed p-3 text-xs text-muted-foreground">
                    {q.type === 'essay'
                      ? t('Provider writes detailed essay answer here...', 'يكتب مقدم الخدمة الإجابة المقالية التفصيلية هنا...')
                      : t('Provider types short answer here...', 'يكتب مقدم الخدمة الإجابة المختصرة هنا...')}
                  </div>
                )}
              </div>
            ))}
          </div>
        ) : (
          <>
            {/* Basic Info (Bilingual) */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{t('Exam Title (English) *', 'عنوان الامتحان (إنجليزي) *')}</Label>
                <Input
                  value={titleEn}
                  onChange={(e) => setTitleEn(e.target.value)}
                  disabled={readOnly || isArchived}
                  placeholder={adminText("Home Wound Care Assessment")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('Exam Title (Arabic)', 'عنوان الامتحان (عربي)')}</Label>
                <Input
                  dir="rtl"
                  value={titleAr}
                  onChange={(e) => setTitleAr(e.target.value)}
                  disabled={readOnly || isArchived}
                  placeholder={t("Home wound dressing assessment", "اختبار تقييم الغيار على الجروح منزلياً")}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('Exam Category', 'تصنيف الامتحان')}</Label>
                <Select value={categoryId} onValueChange={setCategoryId} disabled={readOnly || isArchived}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('General / Uncategorized', 'عام')}</SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>{localizedBilingualName(cat, locale)}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>{t('Linked Service Catalog (Optional)', 'الخدمة المرتبطة (اختياري)')}</Label>
                <Select value={catalogId} onValueChange={setCatalogId} disabled={structureLocked}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">{t('General / Any Service', 'عام / بدون ربط مسبق')}</SelectItem>
                    {catalogServices.map((svc) => (
                      <SelectItem key={svc.id} value={svc.id}>
                        {localizedBilingualName(svc, locale)} ({svc.code})
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>{t('Description (English)', 'الوصف (إنجليزي)')}</Label>
                <Input
                  value={descriptionEn}
                  onChange={(e) => setDescriptionEn(e.target.value)}
                  disabled={readOnly || isArchived}
                />
              </div>
              <div className="space-y-1.5">
                <Label>{t('Description (Arabic)', 'الوصف (عربي)')}</Label>
                <Input
                  dir="rtl"
                  value={descriptionAr}
                  onChange={(e) => setDescriptionAr(e.target.value)}
                  disabled={readOnly || isArchived}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t('Duration (Minutes) *', 'المدة بالدقائق *')}</Label>
                <Input
                  type="number"
                  min={5}
                  max={300}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(Number(e.target.value))}
                  disabled={structureLocked}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t('Passing Score (%) *', 'نسبة النجاح % *')}</Label>
                <Input
                  type="number"
                  min={1}
                  max={100}
                  value={passingScore}
                  onChange={(e) => setPassingScore(Number(e.target.value))}
                  disabled={structureLocked}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t('Max Attempts (1–10)', 'أقصى عدد محاولات')}</Label>
                <Input
                  type="number"
                  min={1}
                  max={10}
                  value={maxAttempts}
                  onChange={(e) => setMaxAttempts(Number(e.target.value))}
                  disabled={structureLocked}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t('Result Release Policy', 'سياسة إظهار النتائج')}</Label>
                <Select
                  value={showResultsPolicy}
                  onValueChange={(v) => setShowResultsPolicy(v as ShowResultsPolicy)}
                  disabled={structureLocked}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="immediate">{t('Immediate after objective grading', 'فوراً بعد التصحيح')}</SelectItem>
                    <SelectItem value="after_review">{t('Hold until Admin releases results', 'تُعرض بعد مراجعة وإطلاق الإدارة')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>{t('Timezone', 'المنطقة الزمنية')}</Label>
                <Select value={timezone} onValueChange={setTimezone} disabled={readOnly || isArchived}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Africa/Cairo">{adminText("Africa/Cairo (Egypt)")}</SelectItem>
                    <SelectItem value="UTC">{adminText("UTC")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col justify-end gap-2 pb-1">
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox
                    checked={randomizeQuestions}
                    disabled={structureLocked}
                    onCheckedChange={(v) => setRandomizeQuestions(v === true)}
                  />
                  {t('Randomize question order', 'ترتيب الأسئلة عشوائياً')}
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox
                    checked={randomizeAnswers}
                    disabled={structureLocked}
                    onCheckedChange={(v) => setRandomizeAnswers(v === true)}
                  />
                  {t('Randomize answer options', 'ترتيب الخيارات عشوائياً')}
                </label>
                <label className="flex items-center gap-2 text-xs">
                  <Checkbox
                    checked={showCorrectAnswers}
                    disabled={readOnly || isArchived}
                    onCheckedChange={(v) => setShowCorrectAnswers(v === true)}
                  />
                  {t('Show explanations after result release', 'عرض التفسير بعد إعلان النتيجة')}
                </label>
              </div>

              <div className="space-y-1.5">
                <Label>{t('Start Availability (Optional)', 'متاح من (اختياري)')}</Label>
                <Input
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  disabled={readOnly || isArchived}
                />
              </div>

              <div className="space-y-1.5">
                <Label>{t('End Availability (Optional)', 'ينتهي في (اختياري)')}</Label>
                <Input
                  type="datetime-local"
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                  disabled={readOnly || isArchived}
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2 lg:col-span-3 grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t('Instructions (English)', 'التعليمات (إنجليزي)')}</Label>
                  <Textarea
                    value={instructionsEn}
                    onChange={(e) => setInstructionsEn(e.target.value)}
                    disabled={readOnly || isArchived}
                    rows={2}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('Instructions (Arabic)', 'التعليمات (عربي)')}</Label>
                  <Textarea
                    dir="rtl"
                    value={instructionsAr}
                    onChange={(e) => setInstructionsAr(e.target.value)}
                    disabled={readOnly || isArchived}
                    rows={2}
                  />
                </div>
              </div>
            </div>

            <Separator />

            {/* Question Builder */}
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold">
                  {t('Questions', 'الأسئلة')} ({questions.length}) · {totalMarks} {t('marks', 'درجة')}
                </h3>
                {!structureLocked && (
                  <div className="flex flex-wrap gap-1.5">
                    <Button type="button" size="sm" variant="secondary" onClick={() => setBankPickerOpen(true)}>
                      <BookOpen className="me-1 h-3.5 w-3.5" />
                      {t('From Bank', 'من البنك')}
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setQuestions([...questions, emptyQuestion('mcq')])}>
                      <Plus className="me-1 h-3.5 w-3.5" />
                      {t('Single Choice', 'اختيار فردي')}
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setQuestions([...questions, emptyQuestion('multi_select')])}>
                      <Plus className="me-1 h-3.5 w-3.5" />
                      {t('Multi-Select', 'اختيار متعدد')}
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setQuestions([...questions, emptyQuestion('true_false')])}>
                      <Plus className="me-1 h-3.5 w-3.5" />
                      {t('True/False', 'صواب/خطأ')}
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setQuestions([...questions, emptyQuestion('short_answer')])}>
                      <Plus className="me-1 h-3.5 w-3.5" />
                      {t('Short Answer', 'إجابة قصيرة')}
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => setQuestions([...questions, emptyQuestion('essay')])}>
                      <Plus className="me-1 h-3.5 w-3.5" />
                      {t('Essay', 'سؤال مقالي')}
                    </Button>
                  </div>
                )}
              </div>

              {questions.map((q, idx) => (
                <div key={q.localId} className="space-y-3 rounded-xl border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="outline" className="font-mono">{adminText("Q")}{idx + 1}</Badge>
                      <Select
                        value={q.type}
                        onValueChange={(v) => {
                          const nextType = v as OnlineQuestionType;
                          updateQ(idx, {
                            type: nextType,
                            options:
                              nextType === 'mcq' || nextType === 'multi_select'
                                ? (q.options.length >= 2 ? q.options : [{ textEn: '', textAr: '' }, { textEn: '', textAr: '' }])
                                : [],
                            correctOptionIndex: 0,
                            correctOptionIndices: [0],
                          });
                        }}
                        disabled={structureLocked}
                      >
                        <SelectTrigger className="h-8 w-[170px]"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="mcq">{t('Single Choice', 'اختيار فردي')}</SelectItem>
                          <SelectItem value="multi_select">{t('Multiple Select', 'اختيار متعدد')}</SelectItem>
                          <SelectItem value="true_false">{t('True / False', 'صواب / خطأ')}</SelectItem>
                          <SelectItem value="short_answer">{t('Short Answer', 'إجابة قصيرة')}</SelectItem>
                          <SelectItem value="essay">{t('Essay', 'سؤال مقالي')}</SelectItem>
                        </SelectContent>
                      </Select>
                      {(q.type === 'short_answer' || q.type === 'essay') && (
                        <Badge variant="warning" className="text-[11px]">{t('Manual Grading', 'تصحيح يدوي')}</Badge>
                      )}
                      {q.bankQuestionId && (
                        <Badge variant="outline" className="text-[11px]">{t('Bank Snapshot', 'من البنك')}</Badge>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <label className="flex items-center gap-1 text-xs text-muted-foreground">
                        <Checkbox
                          checked={q.isRequired}
                          disabled={structureLocked}
                          onCheckedChange={(v) => updateQ(idx, { isRequired: v === true })}
                        />
                        {t('Required', 'مطلوب')}
                      </label>
                      <Label className="text-xs text-muted-foreground">{t('Marks:', 'الدرجة:')}</Label>
                      <Input
                        type="number"
                        min={1}
                        max={100}
                        className="h-8 w-18"
                        value={q.points}
                        onChange={(e) => updateQ(idx, { points: Number(e.target.value) })}
                        disabled={structureLocked}
                      />
                      {!readOnly && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          title={t('Save to Question Bank', 'حفظ في بنك الأسئلة')}
                          onClick={() => handleSaveQuestionToBank(q)}
                        >
                          <BookmarkPlus className="h-3.5 w-3.5" />
                        </Button>
                      )}
                      {!structureLocked && (
                        <>
                          <Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled={idx === 0} onClick={() => moveQuestion(idx, -1)}>
                            <ArrowUp className="h-3.5 w-3.5" />
                          </Button>
                          <Button type="button" size="icon" variant="ghost" className="h-8 w-8" disabled={idx === questions.length - 1} onClick={() => moveQuestion(idx, 1)}>
                            <ArrowDown className="h-3.5 w-3.5" />
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-destructive"
                            onClick={() => setQuestions(questions.filter((_, i) => i !== idx))}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Textarea
                      value={q.textEn}
                      onChange={(e) => updateQ(idx, { textEn: e.target.value })}
                      disabled={structureLocked}
                      rows={2}
                      placeholder={t('Question text (English)...', 'نص السؤال (إنجليزي)...')}
                    />
                    <Textarea
                      dir="rtl"
                      value={q.textAr}
                      onChange={(e) => updateQ(idx, { textAr: e.target.value })}
                      disabled={structureLocked}
                      rows={2}
                      placeholder={t('Question text (Arabic)...', 'نص السؤال (عربي)...')}
                    />
                  </div>

                  {(q.type === 'mcq' || q.type === 'multi_select') && (
                    <div className="space-y-2 ps-2">
                      {q.options.map((opt, oi) => {
                        const checked = q.type === 'mcq' ? q.correctOptionIndex === oi : q.correctOptionIndices.includes(oi);
                        return (
                          <div key={oi} className="flex flex-wrap items-center gap-2 sm:flex-nowrap">
                            <Checkbox
                              checked={checked}
                              disabled={structureLocked}
                              onCheckedChange={() => {
                                if (q.type === 'mcq') updateQ(idx, { correctOptionIndex: oi });
                                else {
                                  const next = checked
                                    ? q.correctOptionIndices.filter((i) => i !== oi)
                                    : [...q.correctOptionIndices, oi];
                                  updateQ(idx, { correctOptionIndices: next.length ? next : [oi] });
                                }
                              }}
                              aria-label={t(`Mark option ${oi + 1} correct`, `تحديد الخيار ${oi + 1} كإجابة صحيحة`)}
                            />
                            <Input
                              value={opt.textEn}
                              onChange={(e) => {
                                const nextOpts = [...q.options];
                                nextOpts[oi] = { ...nextOpts[oi], textEn: e.target.value };
                                updateQ(idx, { options: nextOpts });
                              }}
                              disabled={structureLocked}
                              placeholder={adminText("Option {p0} (EN)", {p0: String(oi + 1)})}
                            />
                            <Input
                              dir="rtl"
                              value={opt.textAr}
                              onChange={(e) => {
                                const nextOpts = [...q.options];
                                nextOpts[oi] = { ...nextOpts[oi], textAr: e.target.value };
                                updateQ(idx, { options: nextOpts });
                              }}
                              disabled={structureLocked}
                              placeholder={`الخيار ${oi + 1} (AR)`}
                            />
                            {!structureLocked && q.options.length > 2 && (
                              <Button
                                type="button"
                                size="icon"
                                variant="ghost"
                                className="h-8 w-8 shrink-0 text-destructive"
                                onClick={() => {
                                  const nextOpts = q.options.filter((_, i) => i !== oi);
                                  const nextCorrect = q.correctOptionIndex >= nextOpts.length ? 0 : q.correctOptionIndex;
                                  const nextIndices = q.correctOptionIndices
                                    .filter((i) => i !== oi)
                                    .map((i) => (i > oi ? i - 1 : i));
                                  updateQ(idx, {
                                    options: nextOpts,
                                    correctOptionIndex: nextCorrect,
                                    correctOptionIndices: nextIndices.length ? nextIndices : [0],
                                  });
                                }}
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </Button>
                            )}
                          </div>
                        );
                      })}
                      {!structureLocked && q.options.length < 6 && (
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => updateQ(idx, { options: [...q.options, { textEn: '', textAr: '' }] })}
                        >
                          <Plus className="me-1 h-3.5 w-3.5" />
                          {t('Add Option', 'إضافة خيار')}
                        </Button>
                      )}
                    </div>
                  )}

                  {q.type === 'true_false' && (
                    <div className="flex items-center gap-4 ps-2 text-sm">
                      <Label className="text-xs text-muted-foreground">{t('Correct Answer:', 'الإجابة الصحيحة:')}</Label>
                      <label className="flex items-center gap-1.5">
                        <Checkbox checked={q.correctBoolean === true} disabled={structureLocked} onCheckedChange={() => updateQ(idx, { correctBoolean: true })} />
                        {t('True', 'صواب')}
                      </label>
                      <label className="flex items-center gap-1.5">
                        <Checkbox checked={q.correctBoolean === false} disabled={structureLocked} onCheckedChange={() => updateQ(idx, { correctBoolean: false })} />
                        {t('False', 'خطأ')}
                      </label>
                    </div>
                  )}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      value={q.explanationEn}
                      onChange={(e) => updateQ(idx, { explanationEn: e.target.value })}
                      disabled={structureLocked}
                      placeholder={t('Explanation EN (optional)', 'تفسير الإجابة (إنجليزي)')}
                    />
                    <Input
                      dir="rtl"
                      value={q.explanationAr}
                      onChange={(e) => updateQ(idx, { explanationAr: e.target.value })}
                      disabled={structureLocked}
                      placeholder={t('Explanation AR (optional)', 'تفسير الإجابة (عربي)')}
                    />
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      {!readOnly && !isArchived && (
        <div className="flex flex-wrap items-center justify-end gap-2 border-t px-6 py-3">
          <Button type="button" variant="outline" onClick={onClose}>
            {t('Cancel', 'إلغاء')}
          </Button>
          <Button type="button" variant="secondary" onClick={() => handleSave(false)} disabled={actions.isLoading}>
            {isPublished ? t('Update Details', 'تحديث البيانات') : t('Save Draft', 'حفظ مسودة')}
          </Button>
          {!isPublished && (
            <Button type="button" onClick={() => handleSave(true)} disabled={actions.isLoading}>
              <Send className="me-1.5 h-3.5 w-3.5" />
              {t('Save & Publish', 'حفظ ونشر')}
            </Button>
          )}
        </div>
      )}

      <QuestionBankDialog
        open={bankPickerOpen}
        onOpenChange={setBankPickerOpen}
        mode="pick"
        onPickQuestions={handleInsertFromBank}
      />
    </div>
  );
}
