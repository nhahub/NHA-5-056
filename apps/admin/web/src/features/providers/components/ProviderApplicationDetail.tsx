import { IdentityAvatar } from '@/components/shared/IdentityAvatar';
import { useAccess } from '@/hooks/useAccess';

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/providers/components/ProviderApplicationDetail.tsx
 * ------------------------------------------------------------------
 * Detailed provider onboarding application review view:
 * - Reads live sibling arrays (`documents`, `interviews`, `practicalExams`,
 *   `requiredDocuments`, `verification`, `blockers`, `profession`)
 * - Document approval/rejection (`documentType`, `fileUrl`, `fileName`)
 * - Online/Offline interview & practical exam scheduling, updating (`completed`/`cancelled`,
 *   `passed`/`failed`), and rescheduling (`POST .../reschedule`)
 * - Strict workflow transitions: start-review -> require-interview -> approve / reject
 * - Provider professional information is inspected read-only; the Provider Portal owns edits
 */

import { useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  ExternalLink,
  Calendar,
  CalendarDays,
  MapPin,
  Video,
  AlertTriangle,
  FileText,
  Clock,
  ShieldCheck,
  Mail,
  Phone,
  Briefcase,
  Inbox,
  UserRound,
  Eye,
  ShieldOff,
} from 'lucide-react';
import { AccountStatusDialog } from '@/components/shared/AccountStatusDialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { toast } from 'sonner';
import { formatDateTime, formatEnumLabel } from '@/lib/format';
import { queryErrorMessage } from '@/lib/queryError';
import {
  getAssessmentResultBadgeVariant,
  getAssessmentStatusBadgeVariant,
  getDocumentStatusBadgeVariant,
  getStatusBadgeVariant,
  useProviderApplication,
  useProviderApplicationActions,
  useProviderAssessments,
} from '../hooks/useProviders';
import {
  getApplicationProviderContact,
  getApplicationProviderName,
  type InterviewType,
  type ProviderApplication,
  type ProviderApplicationDetailResponse,
  type ProviderApplicationInterview,
  type VerificationState,
} from '../types';
import { ProviderProfileSummary } from './ProviderProfileSummary';
import { ProviderDocumentReview } from './ProviderDocumentReview';
import { IdentityAiReviewPanel } from '@/features/verification/components/IdentityAiReviewPanel';
import { DocumentAdvisoryBadge, needsAdvisoryAttention } from '@/features/verification/components/DocumentAdvisoryPanel';
import { useRequestIdentitySelfieMutation } from '../api/endpoints';

interface ProviderApplicationDetailProps {
  application: ProviderApplication;
  onClose?: () => void;
}

type SelectedAssessment =
  | { kind: 'interview'; mode: 'schedule'; item?: undefined }
  | { kind: 'interview'; mode: 'update' | 'reschedule'; item: ProviderApplicationInterview };

const INTERVIEW_TYPES: { value: InterviewType; label: string }[] = [
  { value: 'online', label: 'Online (Video Call)' },
  { value: 'offline', label: 'Offline (In Person)' },
];

const VERIFICATION_STATE_LABEL: Record<VerificationState, string> = {
  verified: 'Verified',
  pending: 'Pending',
  rejected: 'Rejected',
  not_required: 'Not required',
};

const VERIFICATION_ITEMS: {
  key: 'identity' | 'license' | 'experience' | 'interview';
  label: string;
}[] = [
  { key: 'identity', label: 'Identity' },
  { key: 'license', label: 'License' },
  { key: 'experience', label: 'Experience' },
  { key: 'interview', label: 'Interview' },
];

function formatApprovalBlocker(
  blocker: string,
  requiredDocuments: ProviderApplicationDetailResponse['requiredDocuments'],
  locale: 'en' | 'ar',
  adminText: (key: string, params?: Record<string, string | number>) => string,
): string {
  if (blocker === 'profession_missing') {
    return adminText("Profession is not assigned to this application.");
  }
  if (blocker === 'interview_not_passed') {
    return adminText("Required interview must be completed and passed before approval.");
  }
  if (blocker === 'assessment_open') {
    return adminText("An open verification interview has not been finalized.");
  }
  const colonIdx = blocker.indexOf(':');
  if (colonIdx !== -1) {
    const code = blocker.slice(0, colonIdx);
    const key = blocker.slice(colonIdx + 1);
    const match = requiredDocuments.find((doc) => doc.documentType === key);
    const docLabel =
      locale === 'ar'
        ? match?.label || match?.labelEn || key
        : match?.labelEn || match?.label || key;
    if (code === 'document_missing') {
      return adminText("Required document is missing or rejected: {doc}", { doc: docLabel });
    }
    if (code === 'document_pending') {
      return adminText("Document is still awaiting review decision: {doc}", { doc: docLabel });
    }
  }
  return adminText(formatEnumLabel(blocker));
}

function toDatetimeLocalValue(iso?: string | null): string {
  if (!iso) return '';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/** Centered empty state for a tab that has no records yet. */
function EmptyTabState({
  icon: Icon,
  title,
  description,
}: {
  icon: typeof FileText;
  title: string;
  description: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed py-10 text-center">
      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-muted">
        <Icon className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
      </span>
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-xs text-xs text-muted-foreground">{description}</p>
    </div>
  );
}

export function ProviderApplicationDetail({ application: initialApplication }: ProviderApplicationDetailProps) {
  const { text: adminText, t, locale } = useAdminTextLocale()
  const {hasPermission}=useAccess();
  const canInterview=hasPermission('interviews');
  const canManageAccount=hasPermission('providers');

  const { data: liveData, isLoading: detailLoading, isFetching: detailFetching, refetch: refreshDetail } = useProviderApplication(initialApplication.id);
  const [requestSelfie, selfieRequest] = useRequestIdentitySelfieMutation();
  const [selfiePreview, setSelfiePreview] = useState<string | null>(null);
  async function openIdentitySelfie() {
    try { const result = await requestSelfie(initialApplication.id).unwrap(); setSelfiePreview(result.url); }
    catch { toast.error(locale === 'ar' ? 'تعذر فتح السيلفي. حاول مرة أخرى.' : 'Selfie unavailable. Please try again.'); }
    finally { selfieRequest.reset(); }
  }
  const actions = useProviderApplicationActions();
  const assessments = useProviderAssessments();

  const application = liveData?.application ?? initialApplication;
  const documents = liveData?.documents ?? [];
  const interviews = liveData?.interviews ?? [];
  const blockers = liveData?.blockers ?? [];
  const requiredDocuments = liveData?.requiredDocuments ?? [];
  const verification = liveData?.verification ?? application.verification;
  const profession = liveData?.profession;
  const provider = liveData?.provider ?? null;

  const providerName = getApplicationProviderName(application);
  const contact = getApplicationProviderContact(application);
  // the provider's sign-in account (null when the profile has no account attached)
  const providerAccount =
    application.providerId && typeof application.providerId === 'object' && application.providerId.userId && typeof application.providerId.userId === 'object'
      ? application.providerId.userId
      : null;
  const accountActive = providerAccount?.isActive !== false;
  const [accountDialogOpen, setAccountDialogOpen] = useState(false);
  const professionName = (locale === 'ar' ? profession?.nameAr || profession?.nameEn : profession?.nameEn || profession?.nameAr) || '—';
  const submittedAt = formatDateTime(application.submittedAt || application.createdAt);

  const interviewRequired = liveData?.interviewRequired ?? profession?.verification?.interviewRequired !== false;
  const interviewPassed =
    liveData?.interviewPassed ??
    (verification?.interview === 'verified' ||
      interviews.some((item) => item.status === 'completed' && item.result === 'passed'));
  const verificationItems = VERIFICATION_ITEMS.filter(({ key }) =>
    key === 'interview'
      ? verification?.interview
        ? verification.interview !== 'not_required'
        : interviewRequired
      : true,
  );
  const verifiedCount = verification
    ? verificationItems.filter(({ key }) => verification[key] === 'verified').length
    : 0;
  const formattedBlockers = blockers.map((blocker) =>
    formatApprovalBlocker(blocker, requiredDocuments, locale, adminText),
  );
  const statusBadgeLabel =
    application.status === 'interview_required' && interviewPassed
      ? adminText("Interview Passed")
      : adminText(formatEnumLabel(application.status));
  const statusBadgeVariant =
    application.status === 'interview_required' && interviewPassed
      ? blockers.length === 0
        ? 'success'
        : 'info'
      : getStatusBadgeVariant(application.status);

  // Reject application modal state
  const [rejectAppOpen, setRejectAppOpen] = useState(false);
  const [rejectAppReason, setRejectAppReason] = useState('');

  // The document open in the review viewer
  const [reviewDocId, setReviewDocId] = useState<string | null>(null);

  // A document is named as the provider saw it in the app, in the admin's language
  const documentName = (doc: { label?: string; labelEn?: string; documentType: string }) =>
    (locale === 'ar' ? doc.label : doc.labelEn || doc.label) || adminText(formatEnumLabel(doc.documentType));
  const canDecideDocuments = ['under_review','interview_required'].includes(application.status);
  const activeDocuments = documents.filter(doc => doc.isActiveVersion !== false);
  const waitingDocuments = activeDocuments.filter(doc => doc.status === 'pending').sort((a,b) => Number(needsAdvisoryAttention(b.advisory)) - Number(needsAdvisoryAttention(a.advisory)));
  const flaggedCount = waitingDocuments.filter(doc => needsAdvisoryAttention(doc.advisory)).length;
  const missingCount = requiredDocuments.filter(doc => doc.state === 'missing' || doc.state === 'rejected').length;
  const [showHistory, setShowHistory] = useState(false);
  const visibleDocuments = showHistory ? documents : activeDocuments;

  // Schedule / Reschedule / Update interview dialog state
  const [assessmentModal, setAssessmentModal] = useState<SelectedAssessment | null>(null);
  const [assessType, setAssessType] = useState<InterviewType>('online');
  const [assessScheduledAt, setAssessScheduledAt] = useState('');
  const [assessMeetingUrl, setAssessMeetingUrl] = useState('');
  const [assessLocation, setAssessLocation] = useState('');
  const [assessNotes, setAssessNotes] = useState('');
  const [assessUpdateStatus, setAssessUpdateStatus] = useState<'completed' | 'cancelled'>('completed');
  const [assessUpdateResult, setAssessUpdateResult] = useState<'passed' | 'failed'>('passed');

  const openScheduleModal = () => {
    setAssessType('online');
    setAssessScheduledAt('');
    setAssessMeetingUrl('');
    setAssessLocation('');
    setAssessNotes('');
    setAssessmentModal({ kind: 'interview', mode: 'schedule' });
  };

  const openRescheduleModal = (item: ProviderApplicationInterview) => {
    setAssessType(item.interviewType);
    setAssessScheduledAt(toDatetimeLocalValue(item.scheduledAt));
    setAssessMeetingUrl(item.meetingUrl ?? '');
    setAssessLocation(item.location ?? '');
    setAssessNotes(item.notes ?? '');
    setAssessmentModal({
      kind: 'interview',
      mode: 'reschedule',
      item,
    });
  };

  const openUpdateModal = (item: ProviderApplicationInterview) => {
    setAssessUpdateStatus('completed');
    setAssessUpdateResult('passed');
    setAssessNotes(item.outcomeNotes ?? item.notes ?? '');
    setAssessmentModal({
      kind: 'interview',
      mode: 'update',
      item,
    });
  };

  const handleStartReview = async () => {
    try {
      await actions.startReview(application.id).unwrap();
      toast.success(adminText("Application moved to Under Review"));
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Failed to start review'));
    }
  };

  const handleRequireInterview = async () => {
    try {
      await actions.requireInterview(application.id).unwrap();
      toast.success(adminText("Application marked as Interview Required"));
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Failed to require interview'));
    }
  };

  const handleApproveApplication = async () => {
    try {
      await actions.approve(application.id).unwrap();
      toast.success(adminText("Provider application approved!"));
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Cannot approve application yet'));
    }
  };

  const handleConfirmRejectApplication = async () => {
    const trimmed = rejectAppReason.trim();
    if (trimmed.length < 5) {
      toast.error(adminText("Please enter a rejection reason of at least 5 characters"));
      return;
    }
    try {
      await actions.reject({ id: application.id, data: { rejectionReason: trimmed } }).unwrap();
      toast.success(adminText("Provider application rejected"));
      setRejectAppOpen(false);
      setRejectAppReason('');
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Failed to reject application'));
    }
  };

  const handleApproveDoc = async (docId: string) => {
    try {
      await actions.approveDocument({ id: application.id, docId }).unwrap();
      toast.success(adminText("Document approved"));
      return true;
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Failed to approve document'));
      return false;
    }
  };

  const handleRejectDoc = async (docId: string, reason: string) => {
    try {
      await actions.rejectDocument({ id: application.id, docId, data: { rejectionReason: reason } }).unwrap();
      toast.success(adminText("Document rejected"));
      return true;
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Failed to reject document'));
      return false;
    }
  };

  const handleAssessmentSubmit = async () => {
    if (!assessmentModal) return;

    if (assessmentModal.mode === 'update') {
      const payload =
        assessUpdateStatus === 'completed'
          ? {
              status: 'completed' as const,
              result: assessUpdateResult,
              notes: assessNotes.trim() || undefined,
            }
          : {
              status: 'cancelled' as const,
              notes: assessNotes.trim() || undefined,
            };

      try {
        await assessments
          .updateInterview({
            id: application.id,
            itemId: assessmentModal.item.id,
            data: payload,
          })
          .unwrap();
        toast.success(adminText("Interview outcome updated"));
        setAssessmentModal(null);
      } catch (err) {
        toast.error(queryErrorMessage(err, 'Failed to update interview'));
      }
      return;
    }

    // Schedule or Reschedule
    if (!assessScheduledAt) {
      toast.error(adminText("Please select a date and time"));
      return;
    }
    const isoDate = new Date(assessScheduledAt).toISOString();
    if (assessType === 'online' && !assessMeetingUrl.trim().startsWith('https://')) {
      toast.error(adminText("Online interviews require a valid https:// meeting URL"));
      return;
    }
    if (assessType === 'offline' && !assessLocation.trim()) {
      toast.error(adminText("Offline interviews require a location"));
      return;
    }

    const commonPayload = {
      scheduledAt: isoDate,
      meetingUrl: assessType === 'online' ? assessMeetingUrl.trim() : undefined,
      location: assessType === 'offline' ? assessLocation.trim() : undefined,
      notes: assessNotes.trim() || undefined,
    };

    try {
      if (assessmentModal.mode === 'schedule') {
        await assessments
          .scheduleInterview({
            id: application.id,
            data: { interviewType: assessType, ...commonPayload },
          })
          .unwrap();
        toast.success(adminText("Interview scheduled"));
      } else {
        await assessments
          .rescheduleInterview({
            id: application.id,
            itemId: assessmentModal.item.id,
            data: { interviewType: assessType, ...commonPayload },
          })
          .unwrap();
        toast.success(adminText("Interview rescheduled"));
      }
      setAssessmentModal(null);
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Failed to save interview schedule'));
    }
  };

  const isDecided = application.status === 'approved' || application.status === 'rejected';
  const [activeTab, setActiveTab] = useState('profile');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 items-start gap-3">
          <IdentityAvatar name={providerName} photoUrl={typeof application.providerId==='object'?application.providerId?.photoUrl:null} className="h-12 w-12"/>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold tracking-tight">{providerName}</h2>
              <Badge variant={statusBadgeVariant}>
                {statusBadgeLabel}
              </Badge>
              {providerAccount && !accountActive ? (
                <Badge variant="destructive" className="gap-1">
                  <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
                  {t('Account suspended', 'تم إيقاف الحساب')}
                </Badge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
              {contact.email && (
                <span className="inline-flex min-w-0 items-center gap-1.5">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <span className="max-w-[220px] truncate" tabIndex={0}>
                        {contact.email}
                      </span>
                    </TooltipTrigger>
                    <TooltipContent>{contact.email}</TooltipContent>
                  </Tooltip>
                </span>
              )}
              {contact.phone && (
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{contact.phone}</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <Briefcase className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{professionName}</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{adminText("Submitted") + " "}{submittedAt}</span>
              </span>
            </div>
          </div>
        </div>

        {/* Workflow Actions */}
        <div className="flex flex-wrap items-center gap-2 sm:justify-end">
          {canManageAccount && providerAccount ? (
            <Button
              size="sm"
              variant="outline"
              className={accountActive ? 'gap-1.5 border-destructive/50 text-destructive hover:bg-destructive/10 hover:text-destructive' : 'gap-1.5'}
              onClick={() => setAccountDialogOpen(true)}
            >
              {accountActive ? <ShieldOff className="h-4 w-4" aria-hidden="true" /> : <ShieldCheck className="h-4 w-4" aria-hidden="true" />}
              {accountActive ? t('Suspend account', 'إيقاف الحساب') : t('Reactivate account', 'تفعيل الحساب')}
            </Button>
          ) : null}
          {application.status === 'submitted' && (
            <Button size="sm" onClick={handleStartReview} disabled={actions.isLoading}>{adminText("Start Review")}</Button>
          )}
          {application.status === 'under_review' && interviewRequired && !interviewPassed && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleRequireInterview}
              disabled={actions.isLoading}
            >{adminText("Require Interview")}</Button>
          )}
          {!isDecided && (
            <>
              <Button
                size="sm"
                onClick={handleApproveApplication}
                disabled={actions.isLoading || !liveData || !['under_review', 'interview_required'].includes(application.status) || (interviewRequired && !interviewPassed) || blockers.length > 0}
                title={formattedBlockers.length > 0 ? formattedBlockers.join('; ') : adminText("Approve application")}
              >
                <CheckCircle2 className="me-1.5 h-4 w-4" />{adminText("Approve Application")}</Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setRejectAppOpen(true)}
                disabled={actions.isLoading}
              >
                <XCircle className="me-1.5 h-4 w-4" />{adminText("Reject")}</Button>
            </>
          )}
        </div>
      </div>

      {/* Blockers / Rejection Banner */}
      {application.status === 'rejected' && application.rejectionReason && (
        <Alert variant="destructive" icon={<AlertTriangle className="h-4 w-4" />}>
          <AlertDescription>
            <strong>{adminText("Rejection reason:")}</strong> {application.rejectionReason}
          </AlertDescription>
        </Alert>
      )}

      {!isDecided && blockers.length > 0 && (
        <Alert variant="default" icon={<AlertTriangle className="h-4 w-4" />}>
          <AlertDescription className="space-y-1 text-xs">
            <div className="text-sm font-semibold">{adminText("Approval Blockers (")}{blockers.length})</div>
            <ul className="list-disc space-y-1 ps-5">
              {formattedBlockers.map((blocker, idx) => (
                <li key={idx}>{blocker}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {/* Verification Status */}
      {verification && (
        <section className="space-y-2" aria-label={adminText("Verification status")}>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-medium text-muted-foreground">{adminText("Verification Status")}</h3>
            <span className="text-xs font-medium tabular-nums text-muted-foreground">
              {adminText("{p0}/{p1} verified", {
                p0: String(verifiedCount),
                p1: String(verificationItems.length),
              })}
            </span>
          </div>
          <div className={`grid grid-cols-2 gap-2 ${verificationItems.length <= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-4'}`}>
            {verificationItems.map(({ key, label }) => {
              const state = verification[key] ?? 'pending';
              const tone =
                state === 'verified'
                  ? 'border-success/40 bg-success/5 text-success'
                  : state === 'rejected'
                    ? 'border-destructive/40 bg-destructive/5 text-destructive'
                    : 'bg-muted/30 text-muted-foreground';
              const Icon = state === 'verified' ? ShieldCheck : state === 'rejected' ? XCircle : Clock;
              return (
                <div
                  key={key}
                  className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-xs font-medium transition-colors ${tone}`}
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="min-w-0 leading-tight">
                    <div className="truncate">{adminText(label)}</div>
                    <div className="text-[11px] font-normal opacity-80">
                      {adminText(VERIFICATION_STATE_LABEL[state])}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {liveData?.identityAi && <>
        <IdentityAiReviewPanel review={liveData.identityAi} onRefresh={() => { void refreshDetail(); }} refreshing={detailFetching}
          actions={liveData.identityAi.selfieAvailable && <Button variant="outline" size="sm" disabled={selfieRequest.isLoading} onClick={()=>void openIdentitySelfie()}>{t('View selfie','عرض السيلفي')}</Button>} />
        <Dialog open={Boolean(selfiePreview) && Boolean(liveData.identityAi.selfieAvailable)} onOpenChange={open=>{if(!open)setSelfiePreview(null);}}><DialogContent><DialogHeader><DialogTitle>{t('Private selfie','السيلفي الخاص')}</DialogTitle><DialogDescription>{t('For authorized identity review only.','للمراجعة المصرح بها فقط.')}</DialogDescription></DialogHeader>{selfiePreview && <img src={selfiePreview} referrerPolicy="no-referrer" alt={t('Identity selfie','صورة السيلفي')} className="max-h-[60vh] w-full object-contain rounded-lg"/>}</DialogContent></Dialog>
      </>}

      {detailLoading ? (
        <div className="space-y-3" aria-busy="true" aria-live="polite">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-24 w-full rounded-xl" />
        </div>
      ) : (
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="grid h-auto w-full min-w-0 grid-cols-3 gap-1">
            <TabsTrigger value="profile" className="min-h-11 min-w-0 flex-wrap gap-2 px-2 text-xs sm:text-sm">
              <UserRound className="h-4 w-4 shrink-0" aria-hidden="true" />{adminText("Profile")}</TabsTrigger>
            <TabsTrigger value="documents" className="min-h-11 min-w-0 flex-wrap gap-2 px-2 text-xs sm:text-sm">
              <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />{adminText("Documents")}<span className="shrink-0 rounded-full bg-muted-foreground/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                {documents.length}
              </span>
            </TabsTrigger>
            <TabsTrigger value="interviews" className="min-h-11 min-w-0 flex-wrap gap-2 px-2 text-xs sm:text-sm">
              <CalendarDays className="h-4 w-4 shrink-0" aria-hidden="true" />{adminText("Interviews")}<span className="shrink-0 rounded-full bg-muted-foreground/15 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums">
                {interviews.length}
              </span>
            </TabsTrigger>
          </TabsList>

          {/* Profile Tab */}
          <TabsContent value="profile" className="mt-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle level={3} className="text-base">{adminText("Application status and history")}</CardTitle>
                <CardDescription>{adminText("Review dates and decisions recorded on this application.")}</CardDescription>
              </CardHeader>
              <CardContent>
                <dl className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground">{adminText("Current status")}</dt>
                    <dd className="mt-1.5">
                      <Badge variant={statusBadgeVariant}>
                        {statusBadgeLabel}
                      </Badge>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground">{adminText("Submitted")}</dt>
                    <dd className="mt-1.5 text-sm tabular-nums">{submittedAt}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground">{adminText("Reviewed")}</dt>
                    <dd className="mt-1.5 text-sm tabular-nums">
                      {application.reviewedAt ? formatDateTime(application.reviewedAt) : adminText("Not reviewed yet")}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-muted-foreground">{adminText("Last updated")}</dt>
                    <dd className="mt-1.5 text-sm tabular-nums">
                      {formatDateTime(application.updatedAt || application.createdAt)}
                    </dd>
                  </div>
                </dl>
                {application.rejectionReason && (
                  <p className="mt-4 rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                    <strong>{adminText("Rejection reason:")}</strong> {application.rejectionReason}
                  </p>
                )}
              </CardContent>
            </Card>

            {provider ? (
              <ProviderProfileSummary provider={provider} />
            ) : (
              <EmptyTabState
                icon={UserRound}
                title={adminText("No professional profile found")}
                description={adminText("The provider has not submitted professional profile information.")}
              />
            )}
          </TabsContent>

          {/* Documents Tab */}
          <TabsContent value="documents" className="mt-4 space-y-4">
            <section className="space-y-3 rounded-xl border bg-card p-4" aria-label={t('Document review overview','ملخص مراجعة المستندات')}>
              <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">{t('Document review overview','ملخص مراجعة المستندات')}</h3><Button variant="outline" size="sm" disabled={detailFetching} onClick={()=>void refreshDetail()}>{t('Refresh results','تحديث النتائج')}</Button></div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[[t('Current files','المستندات الحالية'),activeDocuments.length],[t('Pending decision','بانتظار القرار'),waitingDocuments.length],[t('Missing / rejected requirements','متطلبات ناقصة أو مرفوضة'),missingCount],[t('AI flags to inspect','ملاحظات للفحص اليدوي'),flaggedCount]].map(([label,count])=><div key={label} className="rounded-lg border p-3"><p className="text-xl font-semibold tabular-nums">{count}</p><p className="text-xs text-muted-foreground">{label}</p></div>)}</div>
              <p className="text-xs text-muted-foreground">{liveData?.documentAiUnavailable ? t('AI results are temporarily unavailable. Manual review remains available.','نتائج الذكاء الاصطناعي غير متاحة حاليًا. يمكنك متابعة المراجعة اليدوية.') : t('AI flags are advisory; all decisions remain with staff. Rejecting an individual document sends a correction reason without rejecting the application.','ملاحظات الذكاء الاصطناعي استرشادية؛ القرار للموظف. رفض مستند واحد يرسل سبب التصحيح دون رفض الطلب بالكامل.')}</p>
              {documents.length > activeDocuments.length && <Button variant="outline" size="sm" aria-pressed={showHistory} onClick={()=>setShowHistory(v=>!v)}>{showHistory ? t('Hide replaced versions','إخفاء النسخ المستبدلة') : t('Show replaced versions','عرض النسخ المستبدلة')}</Button>}
            </section>
            {requiredDocuments.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                <span className="font-medium text-muted-foreground">{adminText("Required for profession:")}</span>
                {requiredDocuments.map((doc) => {
                  const variant =
                    doc.state === 'approved'
                      ? 'success'
                      : doc.state === 'rejected'
                        ? 'destructive'
                        : doc.state === 'missing'
                          ? 'outline'
                          : 'secondary';
                  return (
                    <Badge key={doc.documentType} variant={variant}>
                      {documentName(doc)}
                    </Badge>
                  );
                })}
              </div>
            )}

            {documents.length === 0 ? (
              <EmptyTabState
                icon={Inbox}
                title={adminText("No documents uploaded yet")}
                description={adminText("Uploaded credentials will appear here for review and approval.")}
              />
            ) : (
              <div className="space-y-3">
                {canDecideDocuments && waitingDocuments.length > 0 ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-yellow-300/70 bg-yellow-50 px-4 py-3 dark:border-yellow-500/30 dark:bg-yellow-900/20">
                    <p className="text-sm font-medium text-foreground">
                      {t(`${waitingDocuments.length} documents wait for your decision`, `${waitingDocuments.length} مستندات بانتظار قرارك`)}
                    </p>
                    <Button size="sm" className="gap-1.5" onClick={() => setReviewDocId(waitingDocuments[0].id)}>
                      <FileText className="h-4 w-4" aria-hidden="true" />
                      {t('Review them one by one', 'مراجعتها واحدًا تلو الآخر')}
                    </Button>
                  </div>
                ) : null}
                {visibleDocuments.map((doc) => (
                  <Card key={doc.id} className="transition-shadow hover:shadow-md">
                    <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted">
                          <FileText className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-medium">{documentName(doc)}</span>
                            <Badge variant={getDocumentStatusBadgeVariant(doc.status)}>
                              {adminText(formatEnumLabel(doc.status))}
                            </Badge>
                            {doc.isActiveVersion === false ? <Badge variant="outline">{t('Replaced version','نسخة مستبدلة')}</Badge> : <DocumentAdvisoryBadge review={doc.advisory}/> }
                          </div>
                          <p className="truncate text-xs text-muted-foreground">
                            {doc.fileName || adminText("Document file")}{" " + adminText("• Uploaded") + " "}{formatDateTime(doc.createdAt)}
                          </p>
                          {doc.rejectionReason && (
                            <p className="text-xs text-destructive">{adminText("Reason:") + " "}{doc.rejectionReason}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant={canDecideDocuments && doc.isActiveVersion !== false && doc.status === 'pending' ? 'default' : 'outline'}
                          className="gap-1.5"
                          onClick={() => setReviewDocId(doc.id)}
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                          {canDecideDocuments && doc.isActiveVersion !== false && doc.status === 'pending' ? t('Review', 'مراجعة') : t('View', 'عرض')}
                        </Button>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* Interviews Tab */}
          <TabsContent value="interviews" className="mt-4 space-y-4">
            {canInterview && !isDecided && application.status === 'interview_required' && !interviewPassed && (
              <div className="flex justify-end">
                <Button size="sm" onClick={() => openScheduleModal()}>
                  <Calendar className="me-1.5 h-4 w-4" />{adminText("Schedule Interview")}</Button>
              </div>
            )}

            {interviews.length === 0 ? (
              <EmptyTabState
                icon={CalendarDays}
                title={adminText("No interviews scheduled yet")}
                description={adminText("Schedule an online or in-person interview to evaluate this applicant.")}
              />
            ) : (
              <div className="space-y-3">
                {interviews.map((interview) => (
                  <Card key={interview.id} className="transition-shadow hover:shadow-md">
                    <CardHeader className="pb-3">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex items-start gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                            {interview.interviewType === 'online' ? (
                              <Video className="h-4 w-4" aria-hidden="true" />
                            ) : (
                              <MapPin className="h-4 w-4" aria-hidden="true" />
                            )}
                          </span>
                          <div>
                            <CardTitle className="text-base">
                              {adminText(formatEnumLabel(interview.interviewType))}{" " + adminText("Interview")}</CardTitle>
                            <CardDescription className="mt-0.5 inline-flex items-center gap-1.5">
                              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                              {formatDateTime(interview.scheduledAt)}
                            </CardDescription>
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant={getAssessmentStatusBadgeVariant(interview.status)}>
                            {adminText(formatEnumLabel(interview.status))}
                          </Badge>
                          {interview.result && interview.result !== 'pending' && (
                            <Badge variant={getAssessmentResultBadgeVariant(interview.result)}>
                              {adminText(formatEnumLabel(interview.result))}
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                      {interview.meetingUrl && (
                        <div className="text-xs">
                          <a
                            href={interview.meetingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-primary hover:underline"
                          >
                            <Video className="h-3 w-3" aria-hidden="true" />{adminText("Join meeting")}<ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        </div>
                      )}
                      {interview.location && (
                        <div className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <MapPin className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{interview.location}</span>
                        </div>
                      )}
                      {interview.notes && (
                        <div className="text-xs text-muted-foreground">{adminText("Notes:") + " "}{interview.notes}</div>
                      )}
                      {interview.outcomeNotes && (
                        <div className="rounded-md bg-muted p-2 text-xs">{adminText("Outcome:") + " "}{interview.outcomeNotes}
                        </div>
                      )}
                      {canInterview && !isDecided && application.status === 'interview_required' && ['scheduled', 'confirmed'].includes(interview.status) && (
                        <div className="flex items-center gap-2 pt-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openUpdateModal(interview)}
                          >{adminText("Record Outcome")}</Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openRescheduleModal(interview)}
                          >{adminText("Reschedule")}</Button>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>
      )}

      {/* Reject Application Modal */}
      <Dialog open={rejectAppOpen} onOpenChange={setRejectAppOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{adminText("Reject Provider Application")}</DialogTitle>
            <DialogDescription>{adminText("Provide a clear rejection reason (minimum 5 characters).")}</DialogDescription>
          </DialogHeader>
          <Textarea
            value={rejectAppReason}
            onChange={(e) => setRejectAppReason(e.target.value)}
            placeholder={adminText("Reason for rejecting this application...")}
            rows={4}
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectAppOpen(false)}>{adminText("Cancel")}</Button>
            <Button
              variant="destructive"
              onClick={handleConfirmRejectApplication}
              disabled={actions.isLoading}
            >{adminText("Reject Application")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Document review viewer */}
      {reviewDocId ? (
        <ProviderDocumentReview
          key={reviewDocId}
          applicationId={application.id}
          canDecide={canDecideDocuments}
          documents={[...waitingDocuments, ...documents.filter(doc => !waitingDocuments.some(p => p.id === doc.id))].map((doc) => ({
            id: doc.id,
            label: documentName(doc),
            status: doc.status,
            fileName: doc.fileName,
            createdAt: doc.createdAt,
            rejectionReason: doc.rejectionReason,
            isActiveVersion: doc.isActiveVersion,
            advisory: doc.advisory,
            suggestedLabel: profession?.documentRequirements?.find(req => req.key === doc.advisory?.suggestedKey)?.[locale === 'ar' ? 'nameAr' : 'nameEn'],
          }))}
          startId={reviewDocId}
          onClose={() => setReviewDocId(null)}
          onApprove={handleApproveDoc}
          onReject={handleRejectDoc}
        />
      ) : null}

      {/* Interview Schedule / Reschedule / Update Modal */}
      <Dialog open={Boolean(assessmentModal)} onOpenChange={(o) => !o && setAssessmentModal(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {assessmentModal?.mode === 'schedule' && adminText("Schedule Interview")}
              {assessmentModal?.mode === 'reschedule' && adminText("Reschedule Interview")}
              {assessmentModal?.mode === 'update' && adminText("Record Interview Outcome")}
            </DialogTitle>
          </DialogHeader>

          {assessmentModal?.mode === 'update' ? (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>{adminText("Outcome Status")}</Label>
                <Select
                  value={assessUpdateStatus}
                  onValueChange={(v) => setAssessUpdateStatus(v as 'completed' | 'cancelled')}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="completed">{adminText("Completed")}</SelectItem>
                    <SelectItem value="cancelled">{adminText("Cancelled")}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {assessUpdateStatus === 'completed' && (
                <div className="space-y-2">
                  <Label>{adminText("Assessment Result")}</Label>
                  <Select
                    value={assessUpdateResult}
                    onValueChange={(v) => setAssessUpdateResult(v as 'passed' | 'failed')}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="passed">{adminText("Passed")}</SelectItem>
                      <SelectItem value="failed">{adminText("Failed")}</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              )}

              <div className="space-y-2">
                <Label>{adminText("Outcome Notes")}</Label>
                <Textarea
                  value={assessNotes}
                  onChange={(e) => setAssessNotes(e.target.value)}
                  placeholder={adminText("Reviewer evaluation summary...")}
                  rows={3}
                />
              </div>
            </div>
          ) : (
            <div className="space-y-4 py-2">
              <div className="space-y-2">
                <Label>{adminText("Interview Type")}</Label>
                <Select
                  value={assessType}
                  onValueChange={(v) => setAssessType(v as InterviewType)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {INTERVIEW_TYPES.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {adminText(opt.label)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>{adminText("Date & Time")}</Label>
                <Input
                  type="datetime-local"
                  value={assessScheduledAt}
                  onChange={(e) => setAssessScheduledAt(e.target.value)}
                />
              </div>

              {assessType === 'online' ? (
                <div className="space-y-2">
                  <Label>{adminText("Meeting URL (HTTPS)")}</Label>
                  <Input
                    type="url"
                    value={assessMeetingUrl}
                    onChange={(e) => setAssessMeetingUrl(e.target.value)}
                    placeholder="https://meet.google.com/..."
                  />
                </div>
              ) : (
                <div className="space-y-2">
                  <Label>{adminText("Location Address")}</Label>
                  <Input
                    value={assessLocation}
                    onChange={(e) => setAssessLocation(e.target.value)}
                    placeholder={adminText("Cairo Hub / Clinic address...")}
                  />
                </div>
              )}

              <div className="space-y-2">
                <Label>{adminText("Notes (Optional)")}</Label>
                <Textarea
                  value={assessNotes}
                  onChange={(e) => setAssessNotes(e.target.value)}
                  placeholder={adminText("Instructions for applicant...")}
                  rows={2}
                />
              </div>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setAssessmentModal(null)}>{adminText("Cancel")}</Button>
            <Button onClick={handleAssessmentSubmit} disabled={assessments.isLoading}>{adminText("Save")}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {canManageAccount && providerAccount ? (
        <AccountStatusDialog
          open={accountDialogOpen}
          onOpenChange={setAccountDialogOpen}
          active={accountActive}
          kind="provider"
          name={providerName}
          onConfirm={async (reason) => {
            try {
              await actions.setAccount({ id: application.id, data: { active: !accountActive, reason } }).unwrap();
              toast.success(accountActive ? t('Account suspended', 'تم إيقاف الحساب') : t('Account reactivated', 'تمت إعادة تفعيل الحساب'));
              return null;
            } catch (error) {
              return queryErrorMessage(error, t('The change could not be saved', 'تعذر حفظ التغيير'));
            }
          }}
        />
      ) : null}
    </div>
  );
}
