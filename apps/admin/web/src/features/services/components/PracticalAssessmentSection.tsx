import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/services/components/PracticalAssessmentSection.tsx
 * ------------------------------------------------------------------
 * Service-Specific Practical Assessment Manager.
 * Supports:
 *  - Scheduling Online (Date, Time, Meeting Platform, Meeting URL) or
 *    Offline (Date, Time, Center Name, Physical Location, Governorate, Details)
 *  - Rescheduling upcoming appointments (Online <-> Offline switching, pre-populated,
 *    optional reason, full Rescheduling History preservation)
 *  - Recording final decision (Passed -> Approved | Failed -> Failed, no rescheduling afterward)
 *  - Strictly decoupled from the Online Exams (MCQ) module.
 */


import { useState } from 'react';
import {
  Calendar,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  History,
  Laptop,
  MapPin,
  Play,
  ShieldAlert,
  Video,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime } from '@/lib/format';
import {
  getExamResultBadgeClass,
  getExamStatusBadgeClass,
  useServiceApplicationActions,
} from '../hooks/useServices';
import {
  ASSESSMENT_STATUS_TEXT,
  ASSESSMENT_TYPE_TEXT,
  localizedBilingualName,
  localizeMap,
  useAdminLocale,
} from '../i18n';
import { ServiceStatusBadge } from './ServiceStatusBadge';
import { getExamResultIcon, getExamStatusIcon } from './serviceStatusIcons';
import type {
  ServiceApplicationDetail,
  ServiceApplicationPracticalExam,
} from '../types';

interface PracticalAssessmentSectionProps {
  detail: ServiceApplicationDetail;
}

interface ChecklistScoreDraft {
  item: string;
  maxScore: number;
  passed: boolean;
  score: number;
  note: string;
}

const MEETING_PLATFORMS = ['Google Meet', 'Zoom', 'Microsoft Teams', 'Webex', 'Other'];

function toLocalDatePart(iso?: string | null): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function toLocalTimePart(iso?: string | null): string {
  const date = iso ? new Date(iso) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  if (Number.isNaN(date.getTime())) return '10:00';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  return `${toLocalDatePart(iso)}T${toLocalTimePart(iso)}`;
}

function combineDateTimeWithOffset(dateStr: string, timeStr: string): string | null {
  if (!dateStr || !timeStr) return null;
  const candidate = new Date(`${dateStr}T${timeStr}`);
  if (Number.isNaN(candidate.getTime())) return null;
  return candidate.toISOString();
}

export function PracticalAssessmentSection({ detail }: PracticalAssessmentSectionProps) {
  const { text: adminText } = useAdminTextLocale()

  const { locale, t } = useAdminLocale();
  const actions = useServiceApplicationActions();

  const { application, service, practicalExams, actions: allowedActions } = detail;
  const appId = application.id;
  const activeMethod = application.assessment.type || 'practical';
  const isTerminal = ['approved', 'failed', 'rejected', 'revoked'].includes(application.status);

  // Schedule / Reschedule Practical modal state
  const [scheduleOpen, setScheduleOpen] = useState(false);
  const [editingExam, setEditingExam] = useState<ServiceApplicationPracticalExam | null>(null);
  const [examType, setExamType] = useState<'online' | 'offline'>('online');
  const [examDate, setExamDate] = useState(() => toLocalDatePart());
  const [examTime, setExamTime] = useState('10:00');
  const [timezone, setTimezone] = useState('Africa/Cairo');
  const [meetingPlatform, setMeetingPlatform] = useState('Google Meet');
  const [meetingUrl, setMeetingUrl] = useState('');
  const [locationName, setLocationName] = useState('');
  const [location, setLocation] = useState('');
  const [governorate, setGovernorate] = useState('');
  const [locationDetails, setLocationDetails] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [examDescription, setExamDescription] = useState('');
  const [rescheduleReason, setRescheduleReason] = useState('');
  const [examNotes, setExamNotes] = useState('');

  // Record practical result modal
  const [resultExam, setResultExam] = useState<ServiceApplicationPracticalExam | null>(null);
  const [resultOutcome, setResultOutcome] = useState<'passed' | 'failed' | 'absent'>('passed');
  const [overallScore, setOverallScore] = useState<string>('');
  const [resultFeedback, setResultFeedback] = useState('');
  const [resultNotes, setResultNotes] = useState('');
  const [checklistDraft, setChecklistDraft] = useState<ChecklistScoreDraft[]>([]);

  // Reschedule review modal (if provider requested a reschedule)
  const [rescheduleExam, setRescheduleExam] = useState<ServiceApplicationPracticalExam | null>(null);
  const [rescheduleDecision, setRescheduleDecision] = useState<'approved' | 'declined'>('approved');
  const [rescheduleTime, setRescheduleTime] = useState('');
  const [rescheduleNote, setRescheduleNote] = useState('');

  const defaultChecklistItems = (service?.practicalChecklist || []).map((item) => ({ item, maxScore: 10 }));
  const defaultSkills = service?.assessment?.requiredSkills || [];
  const defaultCriteria = service?.assessment?.criteria || [];
  const todayStr = toLocalDatePart(new Date().toISOString());

  const openScheduleModal = (exam?: ServiceApplicationPracticalExam) => {
    if (exam) {
      setEditingExam(exam);
      setExamType(exam.examType);
      setExamDate(toLocalDatePart(exam.scheduledAt));
      setExamTime(toLocalTimePart(exam.scheduledAt));
      setTimezone(exam.timezone || 'Africa/Cairo');
      setMeetingPlatform(exam.meetingPlatform || 'Google Meet');
      setMeetingUrl(exam.meetingUrl || '');
      setLocationName(exam.locationName || '');
      setLocation(exam.location || '');
      setGovernorate(exam.governorate || '');
      setLocationDetails(exam.locationDetails || '');
      setExamTitle(exam.title || '');
      setExamDescription(exam.description || '');
      setRescheduleReason('');
      setExamNotes(exam.notes || '');
    } else {
      setEditingExam(null);
      setExamType('online');
      const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      setExamDate(toLocalDatePart(tomorrow));
      setExamTime('10:00');
      setTimezone('Africa/Cairo');
      setMeetingPlatform('Google Meet');
      setMeetingUrl('');
      setLocationName('');
      setLocation('');
      setGovernorate('');
      setLocationDetails('');
      setExamTitle(service ? `${localizedBilingualName(service, locale)} — ${t('Practical Assessment', 'التقييم العملي')}` : '');
      setExamDescription('');
      setRescheduleReason('');
      setExamNotes('');
    }
    setScheduleOpen(true);
  };

  const openResultModal = (exam: ServiceApplicationPracticalExam, preset: 'passed' | 'failed' = 'passed') => {
    setResultExam(exam);
    setResultOutcome(preset);
    setOverallScore(exam.overallScore != null ? String(exam.overallScore) : '');
    setResultFeedback(exam.feedback || '');
    setResultNotes(exam.notes || '');
    setChecklistDraft(
      (exam.checklist || []).map((c) => ({
        item: c.item,
        maxScore: c.maxScore || 10,
        passed: c.passed ?? preset === 'passed',
        score: c.score ?? (c.maxScore || 10),
        note: c.note || '',
      })),
    );
  };

  const handleSaveSchedule = async () => {
    const isoScheduledAt = combineDateTimeWithOffset(examDate, examTime);
    if (!isoScheduledAt) {
      toast.error(t('Choose both a valid date and time', 'اختر تاريخاً ووقتاً صحيحين'));
      return;
    }
    if (new Date(isoScheduledAt).getTime() <= Date.now()) {
      toast.error(t('Assessment date & time must be in the future', 'يجب أن يكون موعد التقييم في المستقبل'));
      return;
    }
    if (examType === 'online' && !meetingUrl.trim().startsWith('https://')) {
      toast.error(t('Online assessment requires a valid https:// meeting URL', 'التقييم الأونلاين يتطلب رابط https:// صحيح'));
      return;
    }
    if (examType === 'offline' && location.trim().length < 3) {
      toast.error(t('Offline assessment requires a full physical address (min 3 chars)', 'التقييم الحضوري يتطلب إدخال العنوان بالتفصيل'));
      return;
    }

    const payload = {
      examType,
      scheduledAt: isoScheduledAt,
      timezone: timezone.trim() || 'Africa/Cairo',
      meetingPlatform: examType === 'online' ? meetingPlatform.trim() || 'Google Meet' : undefined,
      meetingUrl: examType === 'online' ? meetingUrl.trim() : undefined,
      locationName: examType === 'offline' ? locationName.trim() || undefined : undefined,
      location: examType === 'offline' ? location.trim() : undefined,
      governorate: examType === 'offline' ? governorate.trim() || undefined : undefined,
      locationDetails: examType === 'offline' ? locationDetails.trim() || undefined : undefined,
      title: examTitle.trim() || undefined,
      instructions: examDescription.trim() || undefined,
      description: examDescription.trim() || undefined,
      rescheduleReason: editingExam && rescheduleReason.trim() ? rescheduleReason.trim() : undefined,
      notes: examNotes.trim() || undefined,
      ...(editingExam
        ? {}
        : {
            checklist: defaultChecklistItems.length ? defaultChecklistItems : undefined,
            requiredSkills: defaultSkills.length ? defaultSkills : undefined,
            criteria: defaultCriteria.length ? defaultCriteria : undefined,
          }),
    };

    const res = editingExam
      ? await actions.updatePractical(appId, editingExam.id, payload)
      : await actions.schedulePractical(appId, payload);
    if (res.success) {
      toast.success(
        editingExam
          ? t('Practical assessment rescheduled and provider notified', 'تم إعادة جدولة التقييم العملي وإشعار مقدم الخدمة')
          : t('Practical assessment scheduled and provider notified', 'تم جدولة التقييم العملي وإشعار مقدم الخدمة'),
      );
      setScheduleOpen(false);
    } else {
      toast.error(adminText(res.error));
    }
  };

  const handleStartPractical = async (examId: string) => {
    const res = await actions.startPractical(appId, examId);
    if (res.success) toast.success(t('Practical assessment marked in progress', 'تم بدء جلسة التقييم العملي'));
    else toast.error(adminText(res.error));
  };

  const handleCancelPractical = async (examId: string) => {
    const res = await actions.cancelPractical(appId, examId);
    if (res.success) toast.success(t('Practical assessment cancelled', 'تم إلغاء موعد التقييم العملي'));
    else toast.error(adminText(res.error));
  };

  const handleRecordResult = async () => {
    if (!resultExam) return;
    const scoreNum = overallScore.trim() !== '' ? Number(overallScore) : undefined;
    if (scoreNum !== undefined && (Number.isNaN(scoreNum) || scoreNum < 0 || scoreNum > 100)) {
      toast.error(t('Overall score must be between 0 and 100', 'الدرجة الإجمالية يجب أن تكون بين 0 و 100'));
      return;
    }
    const cleanNotes = resultFeedback.trim() || undefined;
    const res = await actions.recordPracticalResult(appId, resultExam.id, {
      result: resultOutcome,
      checklist:
        resultOutcome === 'absent' || !checklistDraft.length
          ? undefined
          : checklistDraft.map((row) => ({
              passed: row.passed,
              score: Number(row.score) || 0,
              note: row.note.trim() || undefined,
            })),
      overallScore: scoreNum,
      evaluationNotes: cleanNotes,
      feedback: cleanNotes,
      notes: resultNotes.trim() || undefined,
    });
    if (res.success) {
      toast.success(
        resultOutcome === 'passed'
          ? t('Assessment marked PASSED — service approved for provider', 'تم تسجيل النجاح — تم اعتماد الخدمة لمقدم الخدمة')
          : resultOutcome === 'failed'
            ? t('Assessment marked FAILED — application closed', 'تم تسجيل عدم الاجتياز وإغلاق الطلب')
            : t('No-show recorded', 'تم تسجيل عدم الحضور'),
      );
      setResultExam(null);
    } else {
      toast.error(adminText(res.error));
    }
  };

  const handleReviewReschedule = async () => {
    if (!rescheduleExam) return;
    if (rescheduleDecision === 'approved' && !rescheduleTime) {
      toast.error(t('Select the approved reschedule date and time', 'اختر الموعد الجديد للموافقة'));
      return;
    }
    const res = await actions.reviewReschedule(appId, rescheduleExam.id, {
      decision: rescheduleDecision,
      scheduledAt: rescheduleDecision === 'approved' ? new Date(rescheduleTime).toISOString() : undefined,
      note: rescheduleNote.trim() || undefined,
    });
    if (res.success) {
      toast.success(t('Reschedule request reviewed', 'تم مراجعة طلب تغيير الموعد'));
      setRescheduleExam(null);
    } else {
      toast.error(adminText(res.error));
    }
  };

  return (
    <div className="space-y-4">
      {/* Summary & Primary Schedule Action Card */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3">
          <div>
            <CardTitle className="text-base">{t('Practical Assessment Stage', 'مرحلة التقييم العملي')}</CardTitle>
            <CardDescription>
              {t(
                'Mandatory documents must be accepted before scheduling an online or on-site practical assessment.',
                'يجب اعتماد المستندات الإلزامية أولاً قبل جدولة التقييم العملي أونلاين أو في المقر.',
              )}
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {allowedActions.includes('schedule_practical') && !isTerminal && (
              <Button size="sm" onClick={() => openScheduleModal()} disabled={actions.isLoading}>
                <Calendar className="me-1.5 h-3.5 w-3.5" />
                {t('Schedule Practical Assessment', 'جدولة التقييم العملي')}
              </Button>
            )}
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <p className="text-xs text-muted-foreground">{t('Assessment Type', 'نوع التقييم')}</p>
              <div className="mt-1 flex items-center gap-1.5">
                <Badge>{localizeMap(ASSESSMENT_TYPE_TEXT, activeMethod, locale)}</Badge>
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('Assessment Status', 'حالة التقييم')}</p>
              <div className="mt-1">
                <ServiceStatusBadge
                  label={localizeMap(ASSESSMENT_STATUS_TEXT, application.assessment.status || 'pending', locale)}
                  className={getExamStatusBadgeClass(application.assessment.status || 'pending')}
                />
              </div>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{t('Final Result', 'النتيجة النهائية')}</p>
              <div className="mt-1 flex items-center gap-1.5">
                <ServiceStatusBadge
                  variant="outline"
                  label={
                    application.assessment.scorePercent != null
                      ? `${application.assessment.result || 'pending'} (${application.assessment.scorePercent}%)`
                      : (application.assessment.result || 'pending').toUpperCase()
                  }
                  className={getExamResultBadgeClass(application.assessment.result || 'pending')}
                  icon={getExamResultIcon(application.assessment.result || 'pending')}
                />
              </div>
            </div>
          </div>

          {!allowedActions.includes('schedule_practical') && practicalExams.length === 0 && !isTerminal && (
            <Alert>
              <ShieldAlert className="h-4 w-4" />
              <AlertDescription className="text-xs">
                {t(
                  'Complete mandatory document review and click "Approve Documents & Continue" to unlock Practical Assessment scheduling.',
                  'استكمل مراجعة المستندات الإلزامية واضغط «اعتماد المستندات والمتابعة» لإتاحة جدولة التقييم العملي.',
                )}
              </AlertDescription>
            </Alert>
          )}

          {(defaultSkills.length > 0 || defaultCriteria.length > 0 || (service?.practicalChecklist?.length ?? 0) > 0) && (
            <div className="grid gap-4 border-t pt-4 md:grid-cols-3">
              <div>
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                  {t('Skills Assessed', 'المهارات المُقيّمة')}
                </p>
                {defaultSkills.length ? (
                  <div className="flex flex-wrap gap-1.5">
                    {defaultSkills.map((s) => (
                      <Badge key={s} variant="outline" className="text-xs">
                        {s}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">—</p>
                )}
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                  {t('Evaluation Criteria', 'معايير التقييم')}
                </p>
                {defaultCriteria.length ? (
                  <ul className="list-disc space-y-1 ps-4 text-xs text-muted-foreground">
                    {defaultCriteria.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">—</p>
                )}
              </div>
              <div>
                <p className="mb-1.5 text-xs font-medium text-muted-foreground">
                  {t('Practical Checklist', 'قائمة فحص الأداء العملي')}
                </p>
                {service?.practicalChecklist?.length ? (
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {service.practicalChecklist.map((chk) => (
                      <li key={chk} className="flex items-start gap-1.5">
                        <ClipboardCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                        <span>{chk}</span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-muted-foreground">—</p>
                )}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Practical Assessment Sessions & Rescheduling History */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            {t('Appointments & Rescheduling History', 'مواعيد التقييم وسجل إعادة الجدولة')} ({practicalExams.length})
          </CardTitle>
          <CardDescription>
            {t(
              'Every scheduled appointment and prior rescheduling change is preserved for audit traceability.',
              'يتم حفظ تفاصيل كل موعد وسجل تغييرات المواعيد السابقة بالكامل.',
            )}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {practicalExams.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t('No practical assessment scheduled yet.', 'لم يتم تحديد موعد تقييم عملي بعد.')}
            </p>
          ) : (
            practicalExams.map((exam) => {
              const ExamIcon = exam.examType === 'online' ? Laptop : MapPin;
              const canEditOrGrade = ['scheduled', 'confirmed'].includes(exam.status) && !isTerminal;
              return (
                <div key={exam.id} className="space-y-3 rounded-lg border p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <ExamIcon className="h-4 w-4 text-primary" />
                        <span className="font-medium">
                          {exam.title ||
                            (exam.examType === 'online'
                              ? t('Online Practical Assessment', 'تقييم عملي أونلاين')
                              : t('On-site Practical Assessment', 'تقييم عملي حضوري'))}
                        </span>
                        <Badge variant="outline" className="text-[11px]">
                          {exam.examType === 'online' ? t('Online', 'أونلاين') : t('Offline', 'حضوري')}
                        </Badge>
                        <ServiceStatusBadge
                          label={localizeMap(ASSESSMENT_STATUS_TEXT, exam.status, locale)}
                          className={getExamStatusBadgeClass(exam.status)}
                          icon={getExamStatusIcon(exam.status)}
                        />
                        <ServiceStatusBadge
                          variant="outline"
                          label={exam.result.toUpperCase()}
                          className={getExamResultBadgeClass(exam.result)}
                          icon={getExamResultIcon(exam.result)}
                        />
                      </div>
                      <p className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                        <span className="inline-flex items-center gap-1 font-medium text-foreground">
                          <CalendarClock className="h-3.5 w-3.5 text-primary" />
                          {exam.scheduledAt ? formatDateTime(exam.scheduledAt) : '—'}
                        </span>
                        {exam.timezone && <span>({exam.timezone})</span>}
                        {exam.durationMinutes && (
                          <span>
                            · {exam.durationMinutes} {t('min', 'دقيقة')}
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {exam.examType === 'online' && exam.meetingUrl && (
                    <div className="flex flex-wrap items-center gap-2 rounded-md bg-muted/40 px-3 py-2 text-xs">
                      <Video className="h-3.5 w-3.5 text-blue-600" />
                      {exam.meetingPlatform && <Badge variant="secondary">{exam.meetingPlatform}</Badge>}
                      <a
                        href={exam.meetingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-medium text-primary underline"
                      >
                        {exam.meetingUrl}
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    </div>
                  )}

                  {exam.examType === 'offline' && (exam.locationName || exam.location) && (
                    <div className="flex flex-wrap items-start gap-2 rounded-md bg-muted/40 px-3 py-2 text-xs">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
                      <div className="space-y-0.5">
                        {exam.locationName && <p className="font-semibold">{exam.locationName}</p>}
                        <p>{exam.location}</p>
                        {(exam.governorate || exam.locationDetails) && (
                          <p className="text-muted-foreground">
                            {[exam.governorate, exam.locationDetails].filter(Boolean).join(' · ')}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {exam.description && (
                    <p className="rounded-md bg-muted/30 p-2.5 text-xs text-muted-foreground">
                      <strong>{t('Instructions:', 'التعليمات:')} </strong>
                      {exam.description}
                    </p>
                  )}

                  {exam.feedback && (
                    <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-xs">
                      <span className="font-semibold">{t('Evaluation Notes:', 'ملاحظات النتيجة:')} </span>
                      {exam.feedback}
                    </div>
                  )}

                  {exam.notes && (
                    <div className="rounded-md bg-muted/40 p-3 text-xs">
                      <span className="font-semibold">{t('Staff Notes (Admin-only):', 'ملاحظات إدارية داخلية:')} </span>
                      {exam.notes}
                    </div>
                  )}

                  {/* Rescheduling History */}
                  {exam.reschedulingHistory && exam.reschedulingHistory.length > 0 && (
                    <div className="rounded-md border bg-muted/20 p-3">
                      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                        <History className="h-3.5 w-3.5" />
                        {t('Rescheduling History', 'سجل إعادة الجدولة')} ({exam.reschedulingHistory.length})
                      </p>
                      <ul className="space-y-1.5 text-xs">
                        {exam.reschedulingHistory.map((prev, idx) => (
                          <li key={idx} className="rounded border bg-background p-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-medium">
                                {t('Previous slot:', 'الموعد السابق:')} {formatDateTime(prev.scheduledAt)} (
                                {prev.examType === 'online'
                                  ? prev.meetingPlatform || t('Online', 'أونلاين')
                                  : prev.locationName || prev.location || t('Offline', 'حضوري')}
                                )
                              </span>
                              <span className="text-muted-foreground">
                                {t('Changed at', 'تاريخ التغيير')}: {formatDateTime(prev.rescheduledAt)}
                                {prev.rescheduledBy?.name ? ` · ${prev.rescheduledBy.name}` : ''}
                              </span>
                            </div>
                            {prev.reason && (
                              <p className="mt-1 text-muted-foreground">
                                {t('Reason:', 'السبب:')} {prev.reason}
                              </p>
                            )}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Provider Reschedule Request Alert */}
                  {exam.rescheduleRequest?.status === 'pending' && canEditOrGrade && (
                    <Alert variant="default">
                      <AlertDescription className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="font-semibold">{t('Pending Reschedule Request:', 'طلب تغيير موعد قيد المراجعة:')} </span>
                          {exam.rescheduleRequest.reason}
                        </div>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setRescheduleExam(exam);
                            setRescheduleDecision('approved');
                            setRescheduleTime(toDatetimeLocalValue(exam.scheduledAt));
                            setRescheduleNote('');
                          }}
                        >
                          {t('Review Reschedule', 'مراجعة طلب التأجيل')}
                        </Button>
                      </AlertDescription>
                    </Alert>
                  )}

                  {canEditOrGrade && allowedActions.includes('record_result') && exam.status === 'confirmed' && (
                    <Alert>
                      <AlertDescription>
                        {t('The provider confirmed attendance. After evaluating the session, record Passed or Failed below. A passed result approves the service automatically; confirmation alone does not grant approval.', 'أكد مقدم الخدمة حضور الموعد. بعد إجراء التقييم، سجّل النجاح أو الرسوب بالأسفل. النجاح يعتمد الخدمة تلقائياً؛ تأكيد الموعد وحده لا يمنح الاعتماد.')}
                      </AlertDescription>
                    </Alert>
                  )}

                  {/* Actions for Active Appointment (disabled after Passed / Failed) */}
                  {canEditOrGrade && (
                    <div className="flex flex-wrap gap-2 border-t pt-3">
                      <Button variant="outline" size="sm" onClick={() => openScheduleModal(exam)} disabled={actions.isLoading}>
                        <CalendarClock className="me-1.5 h-3.5 w-3.5" />
                        {t('Reschedule Assessment', 'إعادة جدولة التقييم')}
                      </Button>
                      {allowedActions.includes('start_practical') && (
                        <Button variant="secondary" size="sm" onClick={() => handleStartPractical(exam.id)} disabled={actions.isLoading}>
                          <Play className="me-1.5 h-3.5 w-3.5" />
                          {t('Start Session', 'بدء التقييم')}
                        </Button>
                      )}
                      {allowedActions.includes('record_result') && (
                        <>
                          <Button
                            size="sm"
                            className="bg-emerald-600 text-white hover:bg-emerald-700"
                            onClick={() => openResultModal(exam, 'passed')}
                            disabled={actions.isLoading}
                          >
                            <CheckCircle2 className="me-1.5 h-3.5 w-3.5" />
                            {t('Record Passed', 'تسجيل ناجح')}
                          </Button>
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => openResultModal(exam, 'failed')}
                            disabled={actions.isLoading}
                          >
                            <XCircle className="me-1.5 h-3.5 w-3.5" />
                            {t('Record Failed', 'تسجيل رسوب')}
                          </Button>
                        </>
                      )}
                      {allowedActions.includes('cancel_practical') && (
                        <Button variant="ghost" size="sm" onClick={() => handleCancelPractical(exam.id)} disabled={actions.isLoading}>
                          <XCircle className="me-1.5 h-3.5 w-3.5 text-destructive" />
                          {t('Cancel Appointment', 'إلغاء الموعد')}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </CardContent>
      </Card>

      {/* Schedule / Reschedule Practical Assessment Dialog */}
      <Dialog open={scheduleOpen} onOpenChange={setScheduleOpen}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editingExam
                ? t('Reschedule Practical Assessment', 'إعادة جدولة التقييم العملي')
                : t('Schedule Practical Assessment', 'جدولة التقييم العملي')}
            </DialogTitle>
            <DialogDescription>
              {editingExam
                ? t(
                    'Previous schedule details will be preserved in rescheduling history and the provider will be notified.',
                    'سيتم حفظ بيانات الموعد السابق في السجل وإشعار مقدم الخدمة بالموعد الجديد.',
                  )
                : t(
                    'Select Online or Offline format, date and time, and location or meeting link.',
                    'حدد طريقة التقييم (أونلاين أو حضوري) والتاريخ والوقت وبيانات الجلسة.',
                  )}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label>{t('Assessment Mode', 'نوع التقييم')}</Label>
                <Select value={examType} onValueChange={(v) => setExamType(v as 'online' | 'offline')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="online">{t('Online (Video)', 'أونلاين')}</SelectItem>
                    <SelectItem value="offline">{t('Offline (In Person)', 'حضوري')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t('Assessment Date', 'تاريخ التقييم')}</Label>
                <Input type="date" min={todayStr} value={examDate} onChange={(e) => setExamDate(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>{t('Assessment Time', 'وقت التقييم')}</Label>
                <Input type="time" value={examTime} onChange={(e) => setExamTime(e.target.value)} />
              </div>
            </div>

            {examType === 'online' ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label>{t('Meeting Platform', 'منصة الاجتماع')}</Label>
                  <Select value={meetingPlatform} onValueChange={setMeetingPlatform}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {MEETING_PLATFORMS.map((p) => (
                        <SelectItem key={p} value={p}>{p}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label>{t('Meeting Link (https://)', 'رابط الاجتماع (https://)')}</Label>
                  <Input
                    type="url"
                    value={meetingUrl}
                    onChange={(e) => setMeetingUrl(e.target.value)}
                    placeholder="https://meet.google.com/..."
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label>{t('Clinic / Center Name (Optional)', 'اسم المركز / العيادة')}</Label>
                    <Input
                      value={locationName}
                      onChange={(e) => setLocationName(e.target.value)}
                      placeholder={t('Tabibi Assessment Center', 'مركز تقييم طبيبي')}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label>{t('Governorate / City (Optional)', 'المحافظة / المدينة')}</Label>
                    <Input
                      value={governorate}
                      onChange={(e) => setGovernorate(e.target.value)}
                      placeholder={t('Cairo', 'القاهرة')}
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label>{t('Physical Location Address', 'عنوان المقر بالتفصيل')}</Label>
                  <Input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder={t('Street, building, floor...', 'الشارع، المبنى، الدور...')}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label>{t('Arrival Details (Optional)', 'تفاصيل الوصول (اختياري)')}</Label>
                  <Input
                    value={locationDetails}
                    onChange={(e) => setLocationDetails(e.target.value)}
                    placeholder={t('Room number, landmark...', 'رقم القاعة، علامة مميزة...')}
                  />
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>{t('Title (Optional)', 'عنوان التقييم (اختياري)')}</Label>
              <Input value={examTitle} onChange={(e) => setExamTitle(e.target.value)} />
            </div>

            {editingExam && (
              <div className="space-y-1.5">
                <Label>{t('Reschedule Reason (Optional)', 'سبب إعادة الجدولة (اختياري)')}</Label>
                <Input
                  value={rescheduleReason}
                  onChange={(e) => setRescheduleReason(e.target.value)}
                  placeholder={t('e.g., Evaluator schedule conflict', 'مثال: تعديل في جدول المقيم')}
                />
              </div>
            )}

            <div className="space-y-1.5">
              <Label>{t('Instructions for Provider (Optional)', 'تعليمات لمقدم الخدمة (اختياري)')}</Label>
              <Textarea value={examDescription} onChange={(e) => setExamDescription(e.target.value)} rows={2} />
            </div>

            <div className="space-y-1.5">
              <Label>{t('Internal Staff Notes (Admin-only)', 'ملاحظات إدارية داخلية')}</Label>
              <Textarea value={examNotes} onChange={(e) => setExamNotes(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setScheduleOpen(false)}>{t('Cancel', 'إلغاء')}</Button>
            <Button onClick={handleSaveSchedule} disabled={actions.isLoading}>
              {editingExam ? t('Confirm Reschedule', 'تأكيد إعادة الجدولة') : t('Confirm Schedule', 'تأكيد الجدولة')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Record Practical Result Confirmation Dialog */}
      <Dialog open={Boolean(resultExam)} onOpenChange={(o) => !o && setResultExam(null)}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{t('Confirm Practical Assessment Decision', 'تأكيد نتيجة التقييم العملي')}</DialogTitle>
            <DialogDescription>
              {resultOutcome === 'passed'
                ? t(
                    'Recording PASSED immediately approves this provider for the service and makes them visible to patients.',
                    'تسجيل النجاح يفعّل الخدمة لمقدم الخدمة فوراً ويظهره للمرضى.',
                  )
                : resultOutcome === 'failed'
                  ? t(
                      'Recording FAILED closes this application as Failed, disables rescheduling, and does not grant service eligibility.',
                      'تسجيل عدم الاجتياز يغلق الطلب بنتيجة رسوب ويوقف إعادة الجدولة ولا يمنح صلاحية الخدمة.',
                    )
                  : t('Marks provider as absent so a new slot can be scheduled.', 'يسجل غياب مقدم الخدمة لإتاحة تحديد موعد لاحق.')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>{t('Decision Outcome', 'النتيجة')}</Label>
                <Select value={resultOutcome} onValueChange={(v) => setResultOutcome(v as 'passed' | 'failed' | 'absent')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="passed">{t('Passed (Approve Provider for Service)', 'ناجح (اعتماد الخدمة)')}</SelectItem>
                    <SelectItem value="failed">{t('Failed (Not Approved)', 'راسب (غير معتمد)')}</SelectItem>
                    <SelectItem value="absent">{t('Absent (No Show)', 'غائب')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>{t('Overall Score % (Optional)', 'الدرجة الإجمالية % (اختياري)')}</Label>
                <Input type="number" min={0} max={100} value={overallScore} onChange={(e) => setOverallScore(e.target.value)} />
              </div>
            </div>

            {resultOutcome !== 'absent' && checklistDraft.length > 0 && (
              <div className="space-y-2">
                <Label>{t('Checklist Evaluation', 'تقييم بنود القائمة')}</Label>
                <div className="space-y-2 rounded-lg border p-3">
                  {checklistDraft.map((row, idx) => (
                    <div key={idx} className="grid gap-2 border-b pb-2 last:border-b-0 last:pb-0 sm:grid-cols-[1fr_90px_140px]">
                      <label className="flex items-center gap-2 text-sm">
                        <Checkbox
                          checked={row.passed}
                          onCheckedChange={(checked) => {
                            const next = [...checklistDraft];
                            next[idx] = { ...next[idx], passed: Boolean(checked) };
                            setChecklistDraft(next);
                          }}
                        />
                        <span>{row.item}</span>
                      </label>
                      <Input
                        type="number"
                        min={0}
                        max={row.maxScore}
                        value={row.score}
                        onChange={(e) => {
                          const next = [...checklistDraft];
                          next[idx] = { ...next[idx], score: Number(e.target.value) };
                          setChecklistDraft(next);
                        }}
                        aria-label={adminText("Score for {p0}", {p0: String(row.item)})}
                      />
                      <Input
                        placeholder={t('Note...', 'ملاحظة...')}
                        value={row.note}
                        onChange={(e) => {
                          const next = [...checklistDraft];
                          next[idx] = { ...next[idx], note: e.target.value };
                          setChecklistDraft(next);
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label>{t('Evaluation Notes / Feedback (Optional)', 'ملاحظات التقييم (اختياري)')}</Label>
              <Textarea
                value={resultFeedback}
                onChange={(e) => setResultFeedback(e.target.value)}
                rows={3}
                placeholder={t('Visible assessment feedback or reason for outcome...', 'ملاحظات أو سبب النتيجة...')}
              />
            </div>

            <div className="space-y-1.5">
              <Label>{t('Internal Staff Notes (Admin-only)', 'ملاحظات إدارية داخلية')}</Label>
              <Textarea value={resultNotes} onChange={(e) => setResultNotes(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setResultExam(null)}>{t('Cancel', 'إلغاء')}</Button>
            <Button
              variant={resultOutcome === 'failed' ? 'destructive' : 'default'}
              onClick={handleRecordResult}
              disabled={actions.isLoading}
            >
              {resultOutcome === 'passed'
                ? t('Confirm Passed & Approve', 'تأكيد النجاح واعتماد الخدمة')
                : resultOutcome === 'failed'
                  ? t('Confirm Failed', 'تأكيد الرسوب')
                  : t('Save', 'حفظ')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Review Provider Reschedule Request Dialog */}
      <Dialog open={Boolean(rescheduleExam)} onOpenChange={(o) => !o && setRescheduleExam(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('Review Reschedule Request', 'مراجعة طلب تغيير الموعد')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t('Decision', 'القرار')}</Label>
              <Select value={rescheduleDecision} onValueChange={(v) => setRescheduleDecision(v as 'approved' | 'declined')}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="approved">{t('Approve & Set New Time', 'موافقة وتحديد موعد جديد')}</SelectItem>
                  <SelectItem value="declined">{t('Decline (Keep Current Time)', 'رفض وإبقاء الموعد الحالي')}</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {rescheduleDecision === 'approved' && (
              <div className="space-y-1.5">
                <Label>{t('New Date & Time', 'الموعد الجديد')}</Label>
                <Input type="datetime-local" value={rescheduleTime} onChange={(e) => setRescheduleTime(e.target.value)} />
              </div>
            )}
            <div className="space-y-1.5">
              <Label>{t('Note (Optional)', 'ملاحظة (اختياري)')}</Label>
              <Textarea value={rescheduleNote} onChange={(e) => setRescheduleNote(e.target.value)} rows={2} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRescheduleExam(null)}>{t('Cancel', 'إلغاء')}</Button>
            <Button onClick={handleReviewReschedule} disabled={actions.isLoading}>{t('Save Decision', 'تأكيد القرار')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
