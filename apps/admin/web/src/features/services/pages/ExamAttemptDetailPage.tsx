
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/services/pages/ExamAttemptDetailPage.tsx
 * ------------------------------------------------------------------
 * Online Exam Attempt Inspection, Manual Grading (Draft & Final),
 * Grader Notes (Admin-Only), Result Release, and Retake Workspace.
 */

import { useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  RotateCcw,
  Save,
  Send,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

import { PageHeader } from '@/components/layout/PageHeader';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAccess } from '@/hooks/useAccess';
import { formatDateTime } from '@/lib/format';
import { queryErrorMessage, queryErrorStatus } from '@/lib/queryError';
import { ROUTES } from '@/routes/paths';
import {
  useExamAttemptActions,
  useExamAttemptDetail,
  useServiceApplicationActions,
} from '../hooks/useServices';
import { ATTEMPT_STATUS_TEXT, localizedBilingualName, localizeMap, useAdminLocale } from '../i18n';

interface ManualGradeDraft {
  points: number;
  feedback: string;
}

export function ExamAttemptDetailPage() {
  const { text: adminText } = useAdminTextLocale()

  const { attemptId } = useParams<{ attemptId: string }>();
  const { hasPermission } = useAccess();
  const { locale, t } = useAdminLocale();
  const canView = hasPermission('services');
  const isValidId = Boolean(attemptId && /^[a-f\d]{24}$/i.test(attemptId));

  const { attempt, isLoading, isError, error } = useExamAttemptDetail(canView && isValidId ? attemptId ?? null : null);
  const { gradeAttempt, releaseAttempt, isLoading: isMutating } = useExamAttemptActions();
  const appActions = useServiceApplicationActions();

  const [grades, setGrades] = useState<Record<string, ManualGradeDraft>>({});
  const [graderNotesDraft, setGraderNotesDraft] = useState<string | null>(null);
  const [retakeNote, setRetakeNote] = useState('');

  if (!canView) {
    return (
      <div className="py-12 text-center">
        <AlertTriangle className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
        <h2 className="text-xl font-semibold">{t('Access Restricted', 'صلاحية غير متوفرة')}</h2>
      </div>
    );
  }

  if (isLoading && !attempt) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-muted-foreground">
        <Loader2 className="h-5 w-5 animate-spin" />
        {t('Loading exam attempt...', 'جاري تحميل محاولة الامتحان...')}
      </div>
    );
  }

  if (!attempt || isError || queryErrorStatus(error) === 404) {
    return (
      <div className="space-y-4 py-12 text-center">
        <p className="text-sm text-destructive">{queryErrorMessage(error, t('Attempt not found.', 'المحاولة غير موجودة.'))}</p>
        <Button variant="outline" asChild>
          <Link to={`${ROUTES.services}?tab=attempts`}>{t('Back to Attempts', 'العودة للمحاولات')}</Link>
        </Button>
      </div>
    );
  }

  const manualQuestions = attempt.questions.filter((q) => q.answer?.needsManualGrading);
  const canSubmitGrades = attempt.status === 'submitted' && manualQuestions.length > 0;
  const pendingRelease = attempt.status === 'graded' && attempt.resultsReleased === false;
  const resolvedGraderNotes = graderNotesDraft !== null ? graderNotesDraft : attempt.graderNotes || '';

  const buildGradesPayload = () =>
    manualQuestions
      .filter((q) => Boolean(q.id))
      .map((q) => {
        const draft = grades[q.id!] || {
          points: q.answer?.pointsAwarded ?? 0,
          feedback: q.answer?.feedback || '',
        };
        return {
          questionId: q.id!,
          points: Number(draft.points) || 0,
          feedback: draft.feedback.trim() || undefined,
        };
      });

  const handleSaveGrades = async (asDraft: boolean, releaseNow?: boolean) => {
    const res = await gradeAttempt(attempt.id, {
      grades: buildGradesPayload(),
      graderNotes: resolvedGraderNotes.trim() || undefined,
      draft: asDraft,
      releaseResult: releaseNow,
    });
    if (res.success) {
      toast.success(
        asDraft
          ? t('Draft grades saved', 'تم حفظ مسودة التصحيح')
          : t('Attempt graded successfully', 'تم تصحيح المحاولة بنجاح'),
      );
    } else {
      toast.error(adminText(res.error));
    }
  };

  const handleRelease = async () => {
    const res = await releaseAttempt(attempt.id);
    if (res.success) {
      toast.success(t('Result released to provider & notification sent', 'تم إعلان النتيجة وإشعار مقدم الخدمة'));
    } else {
      toast.error(adminText(res.error));
    }
  };

  const handleAuthorizeRetake = async () => {
    const res = await appActions.allowRetake(attempt.serviceAccessId, {
      note: retakeNote.trim() || undefined,
      maxAttempts: (attempt.maxAttempts ?? attempt.attemptNumber) + 1,
    });
    if (res.success) {
      toast.success(t('Retake authorized for this application', 'تم السماح بإعادة المحاولة لهذا الطلب'));
      setRetakeNote('');
    } else {
      toast.error(adminText(res.error));
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Button variant="ghost" size="sm" className="-ms-2 mb-1" asChild>
          <Link to={`${ROUTES.services}?tab=attempts`}>
            <ArrowLeft className="me-1.5 h-4 w-4 rtl:rotate-180" />
            {t('Back to Attempts', 'العودة إلى المحاولات')}
          </Link>
        </Button>
        <PageHeader
          title={`${attempt.exam?.title || t('Exam Attempt', 'محاولة امتحان')} — #${attempt.attemptNumber}`}
          description={t(
            'Inspect provider answers, grade manual short-answer and essay questions, add internal grader notes, and release results.',
            'مراجعة إجابات مقدم الخدمة وتصحيح الأسئلة المقالية وإضافة الملاحظات الداخلية وإعلان النتائج.',
          )}
        />
      </div>

      {/* Attempt Metadata Summary */}
      <Card>
        <CardContent className="grid gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <p className="text-xs text-muted-foreground">{t('Provider', 'مقدم الخدمة')}</p>
            <p className="mt-1 font-medium">{attempt.provider?.fullName || '—'}</p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t('Service & Application', 'الخدمة والطلب')}</p>
            <p className="mt-1 text-sm font-medium">{attempt.service ? localizedBilingualName(attempt.service, locale) : '—'}</p>
            <Link to={`/services/applications/${attempt.serviceAccessId}`} className="font-mono text-xs text-primary hover:underline">
              #{attempt.serviceAccessId.slice(-8)}
            </Link>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t('Submitted At', 'تاريخ التسليم')}</p>
            <p className="mt-1 text-sm">{attempt.submittedAt ? formatDateTime(attempt.submittedAt) : '—'}</p>
            {attempt.isExpired && <Badge variant="outline" className="mt-1 text-[10px]">{t('Auto-submitted on timeout', 'انتهى الوقت')}</Badge>}
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t('Score Summary', 'ملخص الدرجات')}</p>
            <p className="mt-1 font-semibold tabular-nums">
              {attempt.scorePercent != null ? `${attempt.scorePercent}%` : '—'}
              {attempt.totalPoints != null ? adminText(" ({p0} pts)", {p0: String(attempt.totalPoints)}) : ''}
            </p>
            <p className="text-xs text-muted-foreground">{adminText("Auto:") + " "}{attempt.autoPoints ?? 0}{" " + adminText("· Manual:") + " "}{attempt.manualPoints ?? 0}{" " + adminText("· Pass:") + " "}{attempt.exam?.passingScore ?? '—'}%
            </p>
          </div>
          <div>
            <p className="text-xs text-muted-foreground">{t('Status / Result', 'الحالة والنتيجة')}</p>
            <div className="mt-1 flex flex-wrap gap-1.5">
              <Badge variant={attempt.needsGrading ? 'warning' : 'outline'}>
                {localizeMap(ATTEMPT_STATUS_TEXT, attempt.status, locale)}
              </Badge>
              {attempt.status === 'graded' && (
                <>
                  <Badge variant={attempt.passed ? 'success' : 'destructive'}>
                    {attempt.passed ? t('Passed', 'ناجح') : t('Failed', 'راسب')}
                  </Badge>
                  <Badge variant={attempt.resultsReleased === false ? 'warning' : 'outline'}>
                    {attempt.resultsReleased === false ? t('Pending Release', 'بانتظار الإعلان') : t('Released', 'تم الإعلان')}
                  </Badge>
                </>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Pending Release Banner */}
      {pendingRelease && (
        <Alert>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-3 text-xs">
            <span>
              <strong>{t('Results held under admin-review policy.', 'النتيجة محجوبة لحين الإعلان.')}</strong>{' '}
              {t('Release the graded outcome so the provider can see their score and notification.', 'أعلن النتيجة ليتمكن مقدم الخدمة من رؤيتها وتحديث طلبه.')}
            </span>
            <Button size="sm" onClick={handleRelease} disabled={isMutating}>
              <Send className="me-1.5 h-3.5 w-3.5" />
              {t('Release Results to Provider', 'إعلان النتيجة لمقدم الخدمة')}
            </Button>
          </AlertDescription>
        </Alert>
      )}

      {/* Retake Banner when Application Failed */}
      {attempt.applicationStatus === 'failed' && (
        <Alert>
          <AlertDescription className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs">
              <strong>{t('Application Failed Exam', 'لم يجتز المقدم الامتحان')}</strong> ·{' '}
              {t(`Attempts used: ${attempt.attemptNumber} / ${attempt.maxAttempts ?? 1}`, `المحاولات المستخدمة: ${attempt.attemptNumber} / ${attempt.maxAttempts ?? 1}`)}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Input
                value={retakeNote}
                onChange={(e) => setRetakeNote(e.target.value)}
                placeholder={t('Reason/note for retake...', 'سبب أو ملاحظة الإعادة...')}
                className="h-8 w-56"
              />
              <Button size="sm" variant="secondary" onClick={handleAuthorizeRetake} disabled={appActions.isLoading}>
                <RotateCcw className="me-1.5 h-3.5 w-3.5" />
                {t('Authorize Retake', 'السماح بإعادة الامتحان')}
              </Button>
            </div>
          </AlertDescription>
        </Alert>
      )}

      {/* Questions & Grading Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSaveGrades(false);
        }}
        className="space-y-4"
      >
        {attempt.questions.map((q, idx) => {
          const ans = q.answer;
          const qId = q.id || '';
          const draft = grades[qId] || { points: ans?.pointsAwarded ?? 0, feedback: ans?.feedback || '' };
          const selectedMultiSet = new Set((ans?.selectedOptionIds || []).map(String));

          return (
            <Card key={qId || idx}>
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="font-mono">{adminText("Q")}{idx + 1}</Badge>
                    <Badge variant="secondary">{q.type}</Badge>
                  </div>
                  <div className="flex items-center gap-2 text-xs font-medium">
                    <span>
                      {ans?.pointsAwarded != null ? `${ans.pointsAwarded} / ${q.points}` : `0..${q.points}`} {t('pts', 'درجة')}
                    </span>
                    {ans?.isCorrect === true && <CheckCircle2 className="h-4 w-4 text-green-600" />}
                    {ans?.isCorrect === false && <XCircle className="h-4 w-4 text-destructive" />}
                  </div>
                </div>
                <CardTitle className="pt-2 text-base">
                  {locale === 'ar' ? q.textAr || q.textEn || q.text : q.textEn || q.text}
                </CardTitle>
              </CardHeader>

              <CardContent className="space-y-3">
                {(q.type === 'mcq' || q.type === 'multi_select') && (
                  <div className="space-y-1.5 text-sm">
                    {(q.options || []).map((opt, oi) => {
                      const isProviderChoice =
                        q.type === 'mcq'
                          ? Boolean(ans?.optionId && String(ans.optionId) === String(opt.id))
                          : selectedMultiSet.has(String(opt.id));
                      const isCorrectOption =
                        q.type === 'mcq'
                          ? q.correctOptionIndex === oi
                          : (q.correctOptionIndices || []).includes(oi);
                      return (
                        <div
                          key={opt.id || oi}
                          className={`flex items-center justify-between rounded-md border px-3 py-2 ${
                            isCorrectOption
                              ? 'border-green-300 bg-green-50/40 dark:border-green-800 dark:bg-green-950/20'
                              : isProviderChoice
                                ? 'border-red-300 bg-red-50/40 dark:border-red-800 dark:bg-red-950/20'
                                : ''
                          }`}
                        >
                          <span>{locale === 'ar' ? opt.textAr || opt.textEn || opt.text : opt.textEn || opt.text}</span>
                          <div className="flex gap-1.5 text-xs">
                            {isProviderChoice && <Badge variant="outline">{t('Provider Answer', 'إجابة المقدم')}</Badge>}
                            {isCorrectOption && <Badge variant="success">{t('Correct', 'الإجابة الصحيحة')}</Badge>}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {q.type === 'true_false' && (
                  <div className="flex flex-wrap gap-4 text-sm">
                    <span>
                      <strong>{t('Provider Answer:', 'إجابة المقدم:')} </strong>
                      {ans?.boolValue == null ? '—' : ans.boolValue ? t('True', 'صواب') : t('False', 'خطأ')}
                    </span>
                    <span>
                      <strong>{t('Correct Answer:', 'الإجابة الصحيحة:')} </strong>
                      {q.correctBoolean ? t('True', 'صواب') : t('False', 'خطأ')}
                    </span>
                  </div>
                )}

                {(q.type === 'short_answer' || q.type === 'essay') && (
                  <div className="space-y-3">
                    <div className="rounded-lg bg-muted/40 p-3 text-sm">
                      <p className="text-xs font-medium text-muted-foreground">{t('Submitted Answer', 'الإجابة المرسلة')}</p>
                      <p className="mt-1 whitespace-pre-wrap">{ans?.text || t('(No answer provided)', '(لم تتم الإجابة)')}</p>
                    </div>

                    {canSubmitGrades && ans?.needsManualGrading ? (
                      <div className="grid gap-3 rounded-lg border border-amber-300 bg-amber-50/30 p-3 sm:grid-cols-[140px_1fr] dark:border-amber-900 dark:bg-amber-950/20">
                        <div className="space-y-1">
                          <Label className="text-xs">{t(`Points (0–${q.points})`, `الدرجة (0–${q.points})`)}</Label>
                          <Input
                            type="number"
                            min={0}
                            max={q.points}
                            value={draft.points}
                            onChange={(e) =>
                              setGrades({
                                ...grades,
                                [qId]: { ...draft, points: Number(e.target.value) },
                              })
                            }
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">{t('Evaluator Feedback (Provider-Visible)', 'ملاحظات للمقدم (اختياري)')}</Label>
                          <Input
                            value={draft.feedback}
                            onChange={(e) =>
                              setGrades({
                                ...grades,
                                [qId]: { ...draft, feedback: e.target.value },
                              })
                            }
                          />
                        </div>
                      </div>
                    ) : (
                      ans?.feedback && (
                        <CardDescription>
                          <strong>{t('Feedback:', 'الملاحظات:')}</strong> {ans.feedback}
                        </CardDescription>
                      )
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          );
        })}

        {/* Admin-Only Internal Grader Notes & Submit Buttons */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">{t('Internal Grader Notes (Admin-Only)', 'ملاحظات المصحح الداخلية (للإدارة فقط)')}</CardTitle>
            <CardDescription className="text-xs">
              {t('Never shown to providers.', 'لا تظهر لمقدم الخدمة إطلاقاً.')}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              rows={2}
              value={resolvedGraderNotes}
              disabled={!canSubmitGrades}
              onChange={(e) => setGraderNotesDraft(e.target.value)}
              placeholder={t('Internal grading rationale or verification remarks...', 'ملاحظات التقييم الداخلية...')}
            />
            {canSubmitGrades && (
              <div className="flex flex-wrap justify-end gap-2">
                <Button type="button" variant="outline" disabled={isMutating} onClick={() => handleSaveGrades(true)}>
                  <Save className="me-1.5 h-4 w-4" />
                  {t('Save Draft Grades', 'حفظ مسودة الدرجات')}
                </Button>
                <Button type="button" variant="secondary" disabled={isMutating} onClick={() => handleSaveGrades(false, false)}>
                  <ClipboardCheck className="me-1.5 h-4 w-4" />
                  {t('Save Grades (Hold Release)', 'اعتماد الدرجات دون إعلان')}
                </Button>
                <Button type="submit" disabled={isMutating}>
                  <Send className="me-1.5 h-4 w-4" />
                  {isMutating ? t('Saving...', 'جاري الحفظ...') : t('Finalize & Release Result', 'اعتماد وإعلان النتيجة')}
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
