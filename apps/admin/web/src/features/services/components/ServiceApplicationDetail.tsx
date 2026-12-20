/**
 * src/features/services/components/ServiceApplicationDetail.tsx
 * ------------------------------------------------------------------
 * Phase 3.3 & 3.7 — V3 Service Application Details & Review Workspace.
 * Covers:
 *  - Application Overview & chronological timeline
 *  - Provider general profile + existing approved services (strictly independent)
 *  - Applied service requirements + side-by-side qualifications comparison
 *  - Document verification (presigned download, approve, reject, request replacement/info)
 *  - Service-specific Practical Assessment & Online Exam manager
 *  - Separated Admin-only internal notes vs Provider-visible messages
 *  - Approval gating based on backend blockers & actions
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import { DocumentAdvisoryPanel } from '@/features/verification/components/DocumentAdvisoryPanel';
import { Link } from 'react-router';
import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  FileCheck2,
  FileText,
  History,
  Lock,
  MessageSquarePlus,
  PlayCircle,
  Send,
  ShieldCheck,
  UserRound,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';

import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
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
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { useAccess } from '@/hooks/useAccess';
import { formatDateTime, getInitials } from '@/lib/format';
import { getApplicationStatusBadgeClass, useServiceApplicationActions } from '../hooks/useServices';
import {
  DOCUMENT_STATUS_TEXT,
  SERVICE_APPLICATION_STATUS_TEXT,
  localizedBilingualName,
  localizeMap,
  useAdminLocale,
} from '../i18n';
import { AdditionalRequirementsList } from './AdditionalRequirementsList';
import { PracticalAssessmentSection } from './PracticalAssessmentSection';
import { ServiceStatusBadge } from './ServiceStatusBadge';
import { getApplicationStatusIcon } from './serviceStatusIcons';
import type { ServiceApplicationDetail as ServiceApplicationDetailType } from '../types';

interface ServiceApplicationDetailProps {
  detail: ServiceApplicationDetailType;
}

const BLOCKER_TEXT: Record<string, { en: string; ar: string }> = {
  provider_not_verified: {
    en: 'Provider must complete general onboarding verification first.',
    ar: 'يجب أن يستكمل مقدم الخدمة التوثيق الأساسي أولاً.',
  },
  service_archived: {
    en: 'This catalog service has been archived.',
    ar: 'هذه الخدمة مؤرشفة.',
  },
  provider_type_not_eligible: {
    en: 'Provider type is not eligible for this service.',
    ar: 'تخصص مقدم الخدمة غير مؤهل لهذه الخدمة.',
  },
  requirements_not_met: {
    en: 'Service requirements must be reviewed and approved.',
    ar: 'يجب مراجعة متطلبات الخدمة واعتمادها أولاً.',
  },
  assessment_not_passed: {
    en: 'Required assessment must be passed before final approval.',
    ar: 'يجب اجتياز التقييم المطلوب قبل الاعتماد النهائي.',
  },
  service_missing: {
    en: 'Linked service record no longer exists.',
    ar: 'الخدمة المرتبطة غير موجودة.',
  },
};

export function ServiceApplicationDetail({ detail }: ServiceApplicationDetailProps) {
  const { text: adminText } = useAdminTextLocale()

  const { locale, t } = useAdminLocale();
  const { role, hasPermission } = useAccess();
  const canPractical=hasPermission('practical_exams');
  const actions = useServiceApplicationActions();

  const {
    application,
    provider,
    service,
    requirementChecks,
    serviceDocuments,
    documents,
    blockers,
    readyToApprove,
    actions: allowedActions,
  } = detail;

  const mandatoryDocs = serviceDocuments.filter((d) => d.required);
  const mandatoryPool = mandatoryDocs.length ? mandatoryDocs : serviceDocuments;
  const mandatoryAcceptedCount = mandatoryPool.filter((d) => d.state === 'approved').length;
  const mandatoryTotalCount = mandatoryPool.length;
  const allMandatoryAccepted = mandatoryTotalCount === 0 || mandatoryAcceptedCount === mandatoryTotalCount;
  const isTerminal = ['approved', 'failed', 'rejected', 'revoked'].includes(application.status);

  // 4-step workflow stage index
  const progressStepIndex = (() => {
    const s = application.status;
    if (s === 'approved' || s === 'failed' || s === 'rejected' || s === 'revoked') return 3;
    if (['assessment_pending', 'assessment_scheduled', 'assessment_in_progress', 'passed'].includes(s)) return 2;
    if (['under_review', 'action_required', 'requirements_incomplete', 'resubmitted_pending_review'].includes(s)) return 1;
    return 0;
  })();

  const canRevoke = role === 'owner' || role === 'super-admin';

  // Dialog states
  const [approveReqsOpen, setApproveReqsOpen] = useState(false);
  const [requirementsNote, setRequirementsNote] = useState('');

  const [requestInfoOpen, setRequestInfoOpen] = useState(false);
  const [infoMessage, setInfoMessage] = useState('');

  const [approveOpen, setApproveOpen] = useState(false);
  const [rejectOpen, setRejectOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const [revokeOpen, setRevokeOpen] = useState(false);
  const [revocationReason, setRevocationReason] = useState('');
  const [revokePassword, setRevokePassword] = useState('');

  const [rejectDocId, setRejectDocId] = useState<string | null>(null);
  const [docRejectionReason, setDocRejectionReason] = useState('');

  const [noteInput, setNoteInput] = useState('');
  const [mountTimeMs] = useState(() => Date.now());

  const explainBlocker = (code: string) => {
    if (code.startsWith('document_not_approved:')) {
      const key = code.slice('document_not_approved:'.length);
      return t(`Required document not approved: ${key}`, `المستند المطلوب غير معتمد: ${key}`);
    }
    const found = BLOCKER_TEXT[code];
    return found ? (locale === 'ar' ? found.ar : found.en) : code;
  };

  const handleStartReview = async () => {
    const res = await actions.startReview(application.id);
    if (res.success) toast.success(t('Application moved to Under Review', 'تم بدء مراجعة الطلب'));
    else toast.error(adminText(res.error));
  };

  const handleApproveRequirements = async () => {
    const res = await actions.approveRequirements(application.id, {
      note: requirementsNote.trim() || undefined,
    });
    if (res.success) {
      toast.success(t('Service requirements approved', 'تم اعتماد متطلبات الخدمة'));
      setApproveReqsOpen(false);
      setRequirementsNote('');
    } else {
      toast.error(adminText(res.error));
    }
  };

  const handleRequestInfo = async () => {
    if (infoMessage.trim().length < 5) {
      toast.error(t('Enter at least 5 characters for the provider', 'أدخل 5 أحرف على الأقل'));
      return;
    }
    const res = await actions.requestInfo(application.id, { message: infoMessage.trim() });
    if (res.success) {
      toast.success(t('Additional information requested from provider', 'تم إرسال طلب البيانات لمقدم الخدمة'));
      setRequestInfoOpen(false);
      setInfoMessage('');
    } else {
      toast.error(adminText(res.error));
    }
  };

  const handleApproveApplication = async () => {
    const res = await actions.approveApplication(application.id);
    if (res.success) {
      toast.success(t('Service application approved — provider can now offer this service!', 'تم اعتماد مقدم الخدمة لتقديم هذه الخدمة!'));
      setApproveOpen(false);
    } else {
      toast.error(adminText(res.error));
    }
  };

  const handleRejectApplication = async () => {
    if (rejectionReason.trim().length < 5) {
      toast.error(t('Rejection reason must be at least 5 characters', 'سبب الرفض يجب ألا يقل عن 5 أحرف'));
      return;
    }
    const res = await actions.rejectApplication(application.id, { rejectionReason: rejectionReason.trim() });
    if (res.success) {
      toast.success(t('Service application rejected', 'تم رفض طلب الخدمة'));
      setRejectOpen(false);
      setRejectionReason('');
    } else {
      toast.error(adminText(res.error));
    }
  };

  const handleRevokeApplication = async () => {
    if (revocationReason.trim().length < 5 || !revokePassword) {
      toast.error(t('Enter reason (min 5 chars) and your password', 'أدخل سبب السحب وكلمة المرور'));
      return;
    }
    const res = await actions.revokeApplication(application.id, {
      revocationReason: revocationReason.trim(),
      currentPassword: revokePassword,
    });
    if (res.success) {
      toast.success(t('Service access revoked', 'تم سحب اعتماد الخدمة'));
      setRevokeOpen(false);
      setRevocationReason('');
      setRevokePassword('');
    } else {
      toast.error(adminText(res.error));
    }
  };

  const handleViewDocument = async (docId: string) => {
    const res = await actions.requestDocumentDownloadUrl(application.id, docId);
    if (res.success && res.data.url) {
      window.open(res.data.url, '_blank', 'noopener,noreferrer');
    } else if (!res.success) {
      toast.error(adminText(res.error));
    }
  };

  const handleApproveDoc = async (docId: string) => {
    const res = await actions.approveDocument(application.id, docId);
    if (res.success) toast.success(t('Document approved', 'تم اعتماد المستند'));
    else toast.error(adminText(res.error));
  };

  const handleRejectDoc = async () => {
    if (!rejectDocId) return;
    if (docRejectionReason.trim().length < 5) {
      toast.error(t('Rejection reason must be at least 5 characters', 'سبب رفض المستند يجب ألا يقل عن 5 أحرف'));
      return;
    }
    const res = await actions.rejectDocument(application.id, rejectDocId, {
      rejectionReason: docRejectionReason.trim(),
    });
    if (res.success) {
      toast.success(t('Document rejected', 'تم رفض المستند'));
      setRejectDocId(null);
      setDocRejectionReason('');
    } else {
      toast.error(adminText(res.error));
    }
  };

  const handleAddInternalNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (noteInput.trim().length < 2) {
      toast.error(t('Write a note first', 'اكتب الملاحظة أولاً'));
      return;
    }
    const res = await actions.addInternalNote(application.id, { note: noteInput.trim() });
    if (res.success) {
      toast.success(t('Internal note saved', 'تم حفظ الملاحظة الداخلية'));
      setNoteInput('');
    } else {
      toast.error(adminText(res.error));
    }
  };

  const formatEdu = (entry: string | { degree?: string; institution?: string; graduationYear?: number; year?: number }) => {
    if (typeof entry === 'string') return entry;
    const yr = entry.graduationYear ?? entry.year;
    return [entry.degree, entry.institution, yr ? `(${yr})` : ''].filter(Boolean).join(' — ');
  };

  const formatCert = (entry: string | { name?: string; issuer?: string; year?: number }) => {
    if (typeof entry === 'string') return entry;
    return [entry.name, entry.issuer, entry.year ? `(${entry.year})` : ''].filter(Boolean).join(' — ');
  };

  return (
    <div className="space-y-6">
      {/* Top Action Header */}
      <div className="flex flex-col gap-4 rounded-xl border bg-card p-5 lg:flex-row lg:items-start lg:justify-between">
        <div className="flex items-start gap-3.5">
          {provider?.photoUrl ? (
            <img src={provider.photoUrl} alt={provider.fullName} className="h-12 w-12 rounded-full object-cover" />
          ) : (
            <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
              {getInitials(provider?.fullName || 'P')}
            </span>
          )}
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-xl font-semibold">{provider?.fullName || t('Unknown Provider', 'مقدم خدمة')}</h2>
              {provider?.profession && (
                <Badge variant="outline">{localizedBilingualName(provider.profession, locale)}</Badge>
              )}
              <ServiceStatusBadge
                label={localizeMap(SERVICE_APPLICATION_STATUS_TEXT, application.status, locale)}
                className={getApplicationStatusBadgeClass(application.status)}
                icon={getApplicationStatusIcon(application.status)}
              />
            </div>
            <p className="text-sm text-muted-foreground">
              {t('Applying for:', 'متقدم لخدمة:')}{' '}
              <strong className="text-foreground">{service ? localizedBilingualName(service, locale) : '—'}</strong>
              {service?.code ? <span className="ms-2 font-mono text-xs">({service.code})</span> : null}
            </p>
            <p className="font-mono text-xs text-muted-foreground">
              {t('Application ID:', 'رقم الطلب:')} {application.id}
            </p>
          </div>
        </div>

        {/* Authoritative Decision & Workflow Actions */}
        <div className="flex flex-wrap items-center gap-2">
          {allowedActions.includes('start_review') && (
            <Button size="sm" onClick={handleStartReview} disabled={actions.isLoading}>
              <PlayCircle className="me-1.5 h-4 w-4" />
              {t('Start Review', 'بدء المراجعة')}
            </Button>
          )}
          {allowedActions.includes('approve_requirements') && (
            <Button
              size="sm"
              variant={allMandatoryAccepted ? 'default' : 'secondary'}
              onClick={() => setApproveReqsOpen(true)}
              disabled={actions.isLoading || !allMandatoryAccepted}
              title={
                !allMandatoryAccepted
                  ? t(
                      'All mandatory documents must be accepted before proceeding.',
                      'يجب قبول جميع المستندات الإلزامية قبل المتابعة.',
                    )
                  : ''
              }
            >
              <FileCheck2 className="me-1.5 h-4 w-4" />
              {t('Approve Documents & Continue', 'اعتماد المستندات والمتابعة')}
            </Button>
          )}
          {allowedActions.includes('request_info') && (
            <Button size="sm" variant="outline" onClick={() => setRequestInfoOpen(true)} disabled={actions.isLoading}>
              <MessageSquarePlus className="me-1.5 h-4 w-4" />
              {t('Request Info / Docs', 'طلب بيانات أو مستندات')}
            </Button>
          )}
          {allowedActions.includes('approve') && (
            <Button
              size="sm"
              className="bg-green-600 text-white hover:bg-green-700"
              onClick={() => setApproveOpen(true)}
              disabled={actions.isLoading || !readyToApprove}
              title={!readyToApprove ? blockers.map(explainBlocker).join('; ') : ''}
            >
              <CheckCircle2 className="me-1.5 h-4 w-4" />
              {t('Approve Application', 'اعتماد الخدمة')}
            </Button>
          )}
          {allowedActions.includes('reject') && (
            <Button size="sm" variant="destructive" onClick={() => setRejectOpen(true)} disabled={actions.isLoading}>
              <XCircle className="me-1.5 h-4 w-4" />
              {t('Reject', 'رفض')}
            </Button>
          )}
          {allowedActions.includes('revoke') && canRevoke && (
            <Button size="sm" variant="destructive" onClick={() => setRevokeOpen(true)} disabled={actions.isLoading}>
              <Ban className="me-1.5 h-4 w-4" />
              {t('Revoke Access', 'سحب الاعتماد')}
            </Button>
          )}
        </div>
      </div>

      {/* Blockers / Info / Decision Banners */}
      {blockers.length > 0 && !['approved', 'rejected', 'revoked'].includes(application.status) && (
        <Alert variant="default" icon={<AlertTriangle className="h-4 w-4" />}>
          <AlertDescription className="space-y-1 text-xs">
            <p className="text-sm font-semibold">
              {t(`Approval Blockers (${blockers.length})`, `متطلبات متبقية قبل الاعتماد (${blockers.length})`)}
            </p>
            <ul className="list-disc space-y-0.5 ps-5">
              {blockers.map((b) => (
                <li key={b}>{explainBlocker(b)}</li>
              ))}
            </ul>
          </AlertDescription>
        </Alert>
      )}

      {readyToApprove && application.status === 'passed' && (
        <Alert variant="default">
          <AlertDescription className="flex items-center gap-2 text-sm text-green-700 dark:text-green-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {t(
              'All requirements, documents, and assessments passed. Ready for final service approval.',
              'تم استيفاء جميع المتطلبات والمستندات واجتياز التقييم. الطلب جاهز للاعتماد النهائي.',
            )}
          </AlertDescription>
        </Alert>
      )}

      {application.infoRequest && (
        <Alert variant="default">
          <AlertDescription className="space-y-1 text-xs">
            <p className="font-semibold">{t('Requested Info Message:', 'البيانات المطلوبة من مقدم الخدمة:')}</p>
            <p>{application.infoRequest.message}</p>
            {application.infoRequest.response ? (
              <p className="pt-1 text-green-700 dark:text-green-300">
                <strong>{t('Provider Response:', 'رد مقدم الخدمة:')} </strong>
                {application.infoRequest.response}{' '}
                {application.infoRequest.respondedAt ? `(${formatDateTime(application.infoRequest.respondedAt)})` : ''}
              </p>
            ) : (
              <p className="text-amber-600">{t('Awaiting provider response.', 'بانتظار رد مقدم الخدمة.')}</p>
            )}
          </AlertDescription>
        </Alert>
      )}

      {application.rejectionReason && (
        <Alert variant="destructive">
          <AlertDescription className="text-sm">
            <strong>{t('Rejection Reason:', 'سبب الرفض:')} </strong>
            {application.rejectionReason}
          </AlertDescription>
        </Alert>
      )}

      {application.revocationReason && (
        <Alert variant="destructive">
          <AlertDescription className="text-sm">
            <strong>{t('Revocation Reason:', 'سبب سحب الاعتماد:')} </strong>
            {application.revocationReason}
          </AlertDescription>
        </Alert>
      )}

      {/* 4-Step Application Workflow Progress Indicator */}
      <Card>
        <CardContent className="pt-5">
          <ol className="grid gap-3 sm:grid-cols-4">
            {[
              {
                label: t('1. Submitted (New)', '١. تم التقديم'),
                sub: formatDateTime(application.requestedAt),
              },
              {
                label: t('2. Document Review', '٢. مراجعة الطلب والمستندات'),
                sub:
                  mandatoryTotalCount > 0
                    ? `${mandatoryAcceptedCount}/${mandatoryTotalCount} ${t('Mandatory Accepted', 'مستند إلزامي مقبول')}`
                    : t('Ready for review', 'جاهز للمراجعة'),
              },
              {
                label: t('3. Practical Assessment', '٣. التقييم العملي'),
                sub: localizeMap(SERVICE_APPLICATION_STATUS_TEXT, application.status === 'assessment_pending' || application.status === 'assessment_scheduled' ? application.status : 'assessment_pending', locale),
              },
              {
                label: t('4. Final Decision', '٤. القرار النهائي'),
                sub:
                  application.status === 'approved'
                    ? t('Approved & Active', 'معتمد ومفعّل')
                    : application.status === 'failed'
                      ? t('Failed', 'لم يجتز التقييم')
                      : t('Awaiting outcome', 'بانتظار النتيجة'),
              },
            ].map((step, idx) => {
              const completed = idx < progressStepIndex || (idx === 3 && isTerminal);
              const active = idx === progressStepIndex && !isTerminal;
              return (
                <li
                  key={idx}
                  className={`rounded-lg border p-3 ${
                    active
                      ? 'border-primary bg-primary/5'
                      : completed
                        ? 'border-emerald-500/40 bg-emerald-500/5'
                        : 'border-border bg-muted/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{step.label}</span>
                    {completed ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : active ? (
                      <Clock className="h-4 w-4 text-primary" />
                    ) : null}
                  </div>
                  <p className="mt-1 truncate text-xs text-muted-foreground">{step.sub}</p>
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>

      {/* Workspace Tabs */}
      <Tabs defaultValue="overview" className="w-full">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-3 2xl:grid-cols-6">
          <TabsTrigger value="overview">{t('Overview', 'نظرة عامة')}</TabsTrigger>
          <TabsTrigger value="provider">{t('Provider Info', 'بيانات المقدم')}</TabsTrigger>
          <TabsTrigger value="service">{t('Service & Qualifications', 'الخدمة والمؤهلات')}</TabsTrigger>
          <TabsTrigger value="documents">
            {t('Documents', 'المستندات')} ({documents.length})
          </TabsTrigger>
          <TabsTrigger value="assessment">{t('Assessment', 'التقييم والامتحانات')}</TabsTrigger>
          <TabsTrigger value="notes">{t('Notes & Messages', 'الملاحظات والرسائل')}</TabsTrigger>
        </TabsList>

        {/* A & F: Overview & Application History */}
        <TabsContent value="overview" className="mt-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('Application Summary', 'ملخص الطلب')}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-xs text-muted-foreground">{t('Submitted At', 'تاريخ التقديم')}</p>
                <p className="mt-1 text-sm font-medium">{formatDateTime(application.requestedAt)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('Last Updated', 'آخر تحديث')}</p>
                <p className="mt-1 text-sm font-medium">{formatDateTime(application.updatedAt)}</p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('Reviewed By', 'راجعه')}</p>
                <p className="mt-1 text-sm font-medium">
                  {application.reviewedBy ? `${application.reviewedBy.name} (${application.reviewedBy.role})` : '—'}
                </p>
              </div>
              <div>
                <p className="text-xs text-muted-foreground">{t('Approved At', 'تاريخ الاعتماد')}</p>
                <p className="mt-1 text-sm font-medium">
                  {application.approvedAt ? formatDateTime(application.approvedAt) : '—'}
                </p>
              </div>
              {application.providerNote && (
                <div className="sm:col-span-2 lg:col-span-4 rounded-lg bg-muted/40 p-3 text-sm">
                  <p className="text-xs font-medium text-muted-foreground">{t('Provider Application Note', 'ملاحظة مقدم الخدمة عند التقديم')}</p>
                  <p className="mt-1">{application.providerNote}</p>
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <History className="h-4 w-4 text-primary" />
                {t('Application Timeline', 'سجل مراحل الطلب')}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {application.history.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('No history events yet.', 'لا توجد أحداث مسجلة بعد.')}</p>
              ) : (
                <ol className="space-y-3 border-s ps-4">
                  {application.history.map((entry, idx) => (
                    <li key={idx} className="space-y-1 text-sm">
                      <div className="flex flex-wrap items-center gap-2">
                        <ServiceStatusBadge
                          label={localizeMap(SERVICE_APPLICATION_STATUS_TEXT, entry.status, locale)}
                          className={getApplicationStatusBadgeClass(entry.status)}
                        />
                        <Badge variant="outline" className="text-xs">{entry.actor}</Badge>
                        <span className="text-xs text-muted-foreground">{formatDateTime(entry.at)}</span>
                      </div>
                      {entry.note && <p className="text-xs text-muted-foreground">{entry.note}</p>}
                    </li>
                  ))}
                </ol>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* B: Provider Information (Independent from Service Application) */}
        <TabsContent value="provider" className="mt-4 space-y-4">
          {provider ? (
            <>
              <Card>
                <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <UserRound className="h-4 w-4 text-primary" />
                      {t('Provider General Profile', 'الملف العام لمقدم الخدمة')}
                    </CardTitle>
                    <CardDescription>
                      {t(
                        'General verification is separate from individual service approvals.',
                        'حالة التوثيق العام منفصلة عن اعتمادات الخدمات الفردية.',
                      )}
                    </CardDescription>
                  </div>
                  {provider.generalApplication && (
                    <Button variant="outline" size="sm" asChild>
                      <Link to={`/providers/${provider.generalApplication.id}`}>
                        {t('View Onboarding Application', 'عرض طلب التسجيل الأساسي')}
                        <ExternalLink className="ms-1.5 h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  )}
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <p className="text-xs text-muted-foreground">{t('General Verification', 'حالة التوثيق العام')}</p>
                      <Badge variant={provider.isApproved ? 'success' : 'warning'} className="mt-1">
                        {provider.isApproved ? t('Generally Approved', 'موثق بالمنصة') : t('Pending Onboarding', 'غير موثق')}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{t('Provider Type', 'التخصص')}</p>
                      <p className="mt-1 font-medium">{localizedBilingualName(provider.profession, locale)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{t('Experience', 'سنوات الخبرة')}</p>
                      <p className="mt-1 font-medium">{provider.yearsOfExperience ?? 0} {t('years', 'سنة')}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">{t('Platform Rating', 'التقييم العام')}</p>
                      <p className="mt-1 font-medium">
                        {provider.ratingAvg != null ? `${provider.ratingAvg.toFixed(1)} (${provider.ratingCount})` : '—'}
                      </p>
                    </div>
                  </div>
                  {provider.bio && (
                    <div>
                      <p className="text-xs text-muted-foreground">{t('Bio', 'نبذة مهنية')}</p>
                      <p className="mt-1 text-sm">{provider.bio}</p>
                    </div>
                  )}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">{t('Education', 'المؤهلات الدراسية')}</p>
                      {provider.education.length ? (
                        <ul className="mt-1 list-disc space-y-1 ps-4 text-sm">
                          {provider.education.map((edu, i) => (
                            <li key={i}>{formatEdu(edu)}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-sm text-muted-foreground">—</p>
                      )}
                    </div>
                    <div>
                      <p className="text-xs font-medium text-muted-foreground">{t('Certifications', 'الشهادات المهنية')}</p>
                      {provider.certifications.length ? (
                        <ul className="mt-1 list-disc space-y-1 ps-4 text-sm">
                          {provider.certifications.map((cert, i) => (
                            <li key={i}>{formatCert(cert)}</li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-1 text-sm text-muted-foreground">—</p>
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ShieldCheck className="h-4 w-4 text-green-600" />
                    {t('Existing Approved Services', 'الخدمات المعتمدة مسبقاً')} ({provider.approvedServices.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  {provider.approvedServices.length === 0 ? (
                    <p className="text-sm text-muted-foreground">
                      {t('No other approved services yet.', 'لا توجد خدمات معتمدة أخرى بعد.')}
                    </p>
                  ) : (
                    <div className="flex flex-wrap gap-2">
                      {provider.approvedServices.map((svc) => (
                        <Badge key={svc.id} variant="outline" className="gap-1.5 py-1">
                          <span>{localizedBilingualName(svc, locale)}</span>
                          <span className="font-mono text-[11px] text-muted-foreground">{svc.code}</span>
                        </Badge>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t('Provider record unavailable.', 'بيانات مقدم الخدمة غير متاحة.')}</p>
          )}
        </TabsContent>

        {/* C & D: Service Information & Qualifications Comparison */}
        <TabsContent value="service" className="mt-4 space-y-4">
          {service ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-base">
                    <ClipboardCheck className="h-4 w-4 text-primary" />
                    {t('Eligibility & Qualifications Comparison', 'مقارنة شروط ومؤهلات الخدمة مع ملف المقدم')}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-3">
                    {requirementChecks.map((chk) => (
                      <div
                        key={chk.key}
                        className={`rounded-lg border p-3 ${
                          chk.met
                            ? 'border-green-200 bg-green-50/40 dark:border-green-900 dark:bg-green-950/20'
                            : 'border-red-200 bg-red-50/40 dark:border-red-900 dark:bg-red-950/20'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium capitalize">{chk.key.replace(/_/g, ' ')}</span>
                          <Badge variant={chk.met ? 'success' : 'destructive'}>
                            {chk.met ? t('Met', 'مستوفى') : t('Not Met', 'غير مستوفى')}
                          </Badge>
                        </div>
                        {chk.key === 'experience' && (
                          <p className="mt-1.5 text-xs text-muted-foreground">
                            {t('Required:', 'المطلوب:')} {chk.required ?? 0} {t("years", "سنوات")} · {t('Provider:', 'الحالي:')} {chk.actual ?? 0} {t("years", "سنوات")}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>

                  <Separator />

                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="space-y-2 rounded-lg border p-3.5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t('Required by Service', 'المتطلبات المحددة بالخدمة')}
                      </p>
                      <div className="space-y-2 text-sm">
                        <div>
                          <span className="text-xs text-muted-foreground">{t('Qualifications:', 'المؤهلات:')}</span>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {(service.requirementsDetail?.qualifications || []).map((q) => (
                              <Badge key={q} variant="outline">{q}</Badge>
                            ))}
                            {!service.requirementsDetail?.qualifications?.length && <span className="text-xs text-muted-foreground">—</span>}
                          </div>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">{t('Required Skills:', 'المهارات المطلوبة:')}</span>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {(service.requirementsDetail?.skills || []).map((s) => (
                              <Badge key={s} variant="outline">{s}</Badge>
                            ))}
                            {!service.requirementsDetail?.skills?.length && <span className="text-xs text-muted-foreground">—</span>}
                          </div>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">{t('Required Certificates:', 'الشهادات المطلوبة:')}</span>
                          <div className="mt-1 flex flex-wrap gap-1">
                            {(service.requirementsDetail?.certificates || []).map((c) => (
                              <Badge key={c} variant="outline">{c}</Badge>
                            ))}
                            {!service.requirementsDetail?.certificates?.length && <span className="text-xs text-muted-foreground">—</span>}
                          </div>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">{t('Additional Requirements:', 'متطلبات إضافية:')}</span>
                          <div className="mt-1">
                            <AdditionalRequirementsList value={service.requirementsDetail?.additional} />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 rounded-lg border p-3.5">
                      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        {t('Provider Supporting Evidence', 'المؤهلات والخبرات المقدمة من المقدم')}
                      </p>
                      <div className="space-y-2 text-sm">
                        <p>
                          <span className="text-xs text-muted-foreground">{t('Experience:', 'سنوات الخبرة:')} </span>
                          <strong>{provider?.yearsOfExperience ?? 0} {t('years', 'سنة')}</strong>
                        </p>
                        <div>
                          <span className="text-xs text-muted-foreground">{t('Education:', 'التعليم:')}</span>
                          <ul className="mt-1 list-disc ps-4 text-xs">
                            {provider?.education?.length ? provider.education.map((e, i) => <li key={i}>{formatEdu(e)}</li>) : <li>—</li>}
                          </ul>
                        </div>
                        <div>
                          <span className="text-xs text-muted-foreground">{t('Certifications:', 'الشهادات:')}</span>
                          <ul className="mt-1 list-disc ps-4 text-xs">
                            {provider?.certifications?.length ? provider.certifications.map((c, i) => <li key={i}>{formatCert(c)}</li>) : <li>—</li>}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-base">{t('Catalog Service Details', 'تفاصيل الخدمة في الكتالوج')}</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <p className="text-xs text-muted-foreground">{t('Name (EN / AR)', 'الاسم')}</p>
                    <p className="mt-1 font-medium">{service.nameEn}</p>
                    <p className="text-xs text-muted-foreground" dir="rtl">{service.nameAr}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('Category', 'التصنيف')}</p>
                    <p className="mt-1 font-medium">{service.category ? localizedBilingualName(service.category, locale) : '—'}</p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('Min Price & Unit', 'أقل سعر والوحدة')}</p>
                    <p className="mt-1 font-medium">
                      {service.pricing?.minPrice ? adminText("{p0} EGP / {p1}", {p0: String(service.pricing.minPrice), p1: String(service.pricing.unit)}) : '—'}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">{t('Coverage Governorates', 'المحافظات المغطاة')}</p>
                    <p className="mt-1 text-xs">
                      {service.coverage?.governorates?.length ? service.coverage.governorates.join(', ') : t('All governorates', 'كل المحافظات')}
                    </p>
                  </div>
                  {(service.descriptionEn || service.descriptionAr) && (
                    <div className="sm:col-span-2 lg:col-span-4 space-y-1 text-sm">
                      {service.descriptionEn && <p className="text-muted-foreground">{service.descriptionEn}</p>}
                      {service.descriptionAr && <p className="text-muted-foreground" dir="rtl">{service.descriptionAr}</p>}
                    </div>
                  )}
                </CardContent>
              </Card>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">{t('Service details unavailable.', 'بيانات الخدمة غير متاحة.')}</p>
          )}
        </TabsContent>

        {/* E: Service Documents Review (Secure Download, Approve, Reject, Request Replacement) */}
        <TabsContent value="documents" className="mt-4 space-y-4">
          <Card>
            <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="text-base">{t('Required Service Documents Checklist', 'قائمة المستندات المطلوبة للخدمة')}</CardTitle>
                <CardDescription>
                  {t('All required service documents must be approved before moving to assessment.', 'يجب اعتماد كافة المستندات المطلوبة قبل الانتقال لمرحلة التقييم.')}
                </CardDescription>
              </div>
              {allowedActions.includes('request_info') && (
                <Button variant="outline" size="sm" onClick={() => setRequestInfoOpen(true)}>
                  <MessageSquarePlus className="me-1.5 h-3.5 w-3.5" />
                  {t('Request Additional Document / Info', 'طلب مستند إضافي أو توضيح')}
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2.5">
              {serviceDocuments.length > 0 && (
                <div className="mb-3 rounded-lg border bg-muted/30 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium">
                    <span>
                      {t('Mandatory Documents Progress:', 'تقدم المستندات الإلزامية:')}{' '}
                      <strong className="tabular-nums">
                        {mandatoryAcceptedCount} / {mandatoryTotalCount}
                      </strong>{' '}
                      {t('Accepted', 'مقبول')}
                    </span>
                    {allMandatoryAccepted && (
                      <Badge variant="success" className="text-[11px]">
                        {t('All Mandatory Accepted', 'جميع المستندات الإلزامية مقبولة')}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full bg-emerald-600 transition-all"
                      style={{
                        width: `${mandatoryTotalCount ? Math.round((mandatoryAcceptedCount / mandatoryTotalCount) * 100) : 100}%`,
                      }}
                    />
                  </div>
                </div>
              )}

              {serviceDocuments.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t('This service does not require extra service-specific documents.', 'هذه الخدمة لا تتطلب مستندات إضافية خاصة بها.')}
                </p>
              ) : (
                serviceDocuments.map((req) => (
                  <div key={req.key} className="space-y-2 rounded-lg border p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-medium text-sm">
                            {locale === 'ar' ? req.nameAr : req.nameEn}{' '}
                            <span className="text-xs text-muted-foreground">({locale === 'ar' ? req.nameEn : req.nameAr})</span>
                          </p>
                          <Badge variant={req.required ? 'secondary' : 'outline'} className="text-[10px]">
                            {req.required ? t('Mandatory', 'إلزامي') : t('Optional', 'اختياري')}
                          </Badge>
                          {req.version && req.latestDocumentId && (
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {t("Version", "الإصدار")} {req.version}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          <span className="font-mono">{req.key}</span>
                          {req.fileName ? ` · ${req.fileName}` : ''}
                          {req.uploadedAt ? ` · ${formatDateTime(req.uploadedAt)}` : ''}
                          {req.acceptedFormats?.length ? ` · ${req.acceptedFormats.join(', ').toUpperCase()}` : ''}
                          {req.maxSizeMb ? adminText(" · max {p0} MB", {p0: String(req.maxSizeMb)}) : ''}
                          {req.expiryRequired ? ` · ${t('Expiry date required', 'تاريخ الانتهاء مطلوب')}` : ''}
                        </p>
                        {req.rejectionReason && (
                          <p className="mt-1 text-xs text-destructive">
                            {t('Rejection reason:', 'سبب الرفض:')} {req.rejectionReason}
                          </p>
                        )}
                      </div>
                      <Badge
                        variant={
                          req.state === 'approved'
                            ? 'success'
                            : req.state === 'rejected'
                              ? 'destructive'
                              : req.state === 'resubmitted_pending_review' || req.state === 'pending'
                                ? 'warning'
                                : 'outline'
                        }
                      >
                        {localizeMap(DOCUMENT_STATUS_TEXT, req.state, locale)}
                      </Badge>
                    </div>

                    {req.advisory && <DocumentAdvisoryPanel review={req.advisory} suggestedLabel={serviceDocuments.find(d=>d.key===req.advisory?.suggestedKey)?.[locale === 'ar' ? 'nameAr' : 'nameEn']} />}
                    {req.latestDocumentId && (
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleViewDocument(req.latestDocumentId!)}
                          disabled={actions.isFetchingDocUrl}
                        >
                          <ExternalLink className="me-1.5 h-3.5 w-3.5" />
                          {t('Preview / Download', 'معاينة / تحميل')}
                        </Button>
                        {!isTerminal && req.state !== 'approved' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleApproveDoc(req.latestDocumentId!)}
                            disabled={actions.isLoading}
                          >
                            <CheckCircle2 className="me-1 h-3.5 w-3.5 text-green-600" />
                            {t('Accept Document', 'قبول المستند')}
                          </Button>
                        )}
                        {!isTerminal && req.state !== 'rejected' && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setRejectDocId(req.latestDocumentId!);
                              setDocRejectionReason('');
                            }}
                            disabled={actions.isLoading}
                          >
                            <XCircle className="me-1 h-3.5 w-3.5" />
                            {t('Reject Document', 'رفض وطلب استبدال')}
                          </Button>
                        )}
                      </div>
                    )}

                    {req.history && req.history.length > 1 && (
                      <div className="mt-2 rounded-md border bg-muted/20 p-2.5">
                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                          {t('Document Version History', 'سجل نسخ المستند')} ({req.history.length})
                        </p>
                        <ul className="space-y-1 text-xs">
                          {req.history.map((ver) => (
                            <li key={ver.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-1 first:border-t-0 first:pt-0">
                              <span className="min-w-0 truncate">
                                <span className="font-mono font-semibold">{t("Version", "الإصدار")} {ver.version || 1}</span> · {ver.fileName} ·{' '}
                                {formatDateTime(ver.uploadedAt)}
                                {ver.rejectionReason ? ` — ${t('Reason:', 'السبب:')} ${ver.rejectionReason}` : ''}
                              </span>
                              <Badge variant="outline" className="text-[10px]">
                                {localizeMap(DOCUMENT_STATUS_TEXT, ver.status, locale)}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">{t('Uploaded Provider Documents', 'المستندات المرفوعة')} ({documents.length})</CardTitle>
              <CardDescription>
                {t('Secure access uses temporary signed URLs; files are never exposed publicly.', 'يتم عرض الملفات عبر روابط مؤقتة وموقّعة من السيرفر فقط.')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {documents.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('No documents uploaded yet.', 'لم يتم رفع أي مستندات بعد.')}</p>
              ) : (
                documents.map((doc) => {
                  const isExpired = doc.expiresAt ? new Date(doc.expiresAt).getTime() < mountTimeMs : false;
                  return (
                    <div key={doc.id} className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <FileText className="h-4 w-4 text-primary" />
                          <span className="font-medium text-sm">{doc.label}</span>
                          <Badge
                            variant={
                              doc.status === 'approved' ? 'success' : doc.status === 'rejected' ? 'destructive' : 'warning'
                            }
                          >
                            {localizeMap(DOCUMENT_STATUS_TEXT, doc.status, locale)}
                          </Badge>
                          {doc.expiresAt && (
                            <Badge variant={isExpired ? 'destructive' : 'outline'} className="text-xs">
                              {t('Expires:', 'ينتهي:')} {new Date(doc.expiresAt).toLocaleDateString()}
                            </Badge>
                          )}
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                          {doc.fileName} · {t('Uploaded', 'رُفع')}: {formatDateTime(doc.createdAt)}
                          {doc.reviewedBy ? ` · ${t('Reviewed by', 'راجعه')}: ${doc.reviewedBy.name}` : ''}
                        </p>
                        {doc.rejectionReason && (
                          <p className="text-xs text-destructive">
                            {t('Rejection reason:', 'سبب الرفض:')} {doc.rejectionReason}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleViewDocument(doc.id)}
                          disabled={actions.isFetchingDocUrl}
                        >
                          <ExternalLink className="me-1.5 h-3.5 w-3.5" />
                          {t('Open File', 'عرض الملف')}
                        </Button>
                        {!['approved', 'rejected', 'revoked'].includes(application.status) && doc.status !== 'approved' && (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => handleApproveDoc(doc.id)}
                            disabled={actions.isLoading}
                          >
                            <CheckCircle2 className="me-1 h-3.5 w-3.5 text-green-600" />
                            {t('Approve', 'اعتماد')}
                          </Button>
                        )}
                        {!['approved', 'rejected', 'revoked'].includes(application.status) && doc.status !== 'rejected' && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => {
                              setRejectDocId(doc.id);
                              setDocRejectionReason('');
                            }}
                            disabled={actions.isLoading}
                          >
                            <XCircle className="me-1 h-3.5 w-3.5" />
                            {t('Reject / Replace', 'رفض وطلب بديل')}
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* Assessment Management */}
        <TabsContent value="assessment" className="mt-4">
          {canPractical ? <PracticalAssessmentSection detail={detail} /> : <p className="rounded-xl border p-4 text-sm text-muted-foreground">{t('Practical assessment actions require a separate permission.','إجراءات التقييم العملي تتطلب صلاحية مستقلة.')}</p>}
        </TabsContent>

        {/* G: Internal Notes vs Provider-Visible Messages */}
        <TabsContent value="notes" className="mt-4 grid gap-4 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Lock className="h-4 w-4 text-amber-600" />
                {t('Internal Staff Notes (Admin-Only)', 'ملاحظات إدارية داخلية (للإدارة فقط)')}
              </CardTitle>
              <CardDescription>
                {t('Private audit notes for administrators. Never sent to or shown to Providers.', 'ملاحظات سرية لفريق الإدارة، لا تظهر مطلقاً لمقدم الخدمة.')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <form onSubmit={handleAddInternalNote} className="space-y-2">
                <Textarea
                  value={noteInput}
                  onChange={(e) => setNoteInput(e.target.value)}
                  placeholder={t('Write an internal evaluation or verification note...', 'اكتب ملاحظة داخلية للإدارة...')}
                  rows={3}
                />
                <Button type="submit" size="sm" disabled={actions.isLoading}>
                  <Send className="me-1.5 h-3.5 w-3.5" />
                  {t('Save Internal Note', 'حفظ الملاحظة الداخلية')}
                </Button>
              </form>

              <Separator />

              {application.internalNotes.length === 0 ? (
                <p className="text-sm text-muted-foreground">{t('No internal notes recorded yet.', 'لا توجد ملاحظات داخلية بعد.')}</p>
              ) : (
                <div className="space-y-2.5">
                  {application.internalNotes.map((entry) => (
                    <div key={entry.id} className="rounded-lg border bg-muted/30 p-3 text-sm">
                      <p>{entry.note}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {entry.createdBy?.name || adminText("Admin")} ({entry.createdBy?.role || 'staff'}) · {formatDateTime(entry.createdAt)}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Clock className="h-4 w-4 text-primary" />
                {t('Provider-Visible Messages & Decisions', 'الرسائل والقرارات الظاهرة لمقدم الخدمة')}
              </CardTitle>
              <CardDescription>
                {t('Messages sent via Request Info, Requirements Notes, Rejection, or Revocation.', 'الرسائل والملاحظات التي يراها مقدم الخدمة في متابعة الطلب.')}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              {application.requirementsNote && (
                <div className="rounded-lg border p-3">
                  <p className="text-xs font-semibold text-muted-foreground">{t('Requirements Review Note', 'ملاحظة اعتماد المتطلبات')}</p>
                  <p className="mt-1">{application.requirementsNote}</p>
                </div>
              )}
              {application.infoRequest && (
                <div className="rounded-lg border p-3">
                  <p className="text-xs font-semibold text-muted-foreground">{t('Info Request Sent to Provider', 'طلب استكمال البيانات')}</p>
                  <p className="mt-1">{application.infoRequest.message}</p>
                  {application.infoRequest.response && (
                    <p className="mt-2 rounded bg-muted/40 p-2 text-xs">
                      <strong>{t('Provider Reply:', 'رد المقدم:')}</strong> {application.infoRequest.response}
                    </p>
                  )}
                </div>
              )}
              {application.rejectionReason && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">
                  <p className="text-xs font-semibold text-destructive">{t('Rejection Reason', 'سبب الرفض')}</p>
                  <p className="mt-1">{application.rejectionReason}</p>
                </div>
              )}
              {application.revocationReason && (
                <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-3">
                  <p className="text-xs font-semibold text-destructive">{t('Revocation Reason', 'سبب سحب الاعتماد')}</p>
                  <p className="mt-1">{application.revocationReason}</p>
                </div>
              )}
              {!application.requirementsNote && !application.infoRequest && !application.rejectionReason && !application.revocationReason && (
                <p className="text-muted-foreground">{t('No provider-facing messages yet.', 'لا توجد رسائل موجهة لمقدم الخدمة بعد.')}</p>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Approve Requirements Dialog */}
      <Dialog open={approveReqsOpen} onOpenChange={setApproveReqsOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('Approve Requirements & Proceed to Assessment', 'اعتماد المتطلبات والانتقال للتقييم')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>{t('Note to Provider (Optional)', 'ملاحظة لمقدم الخدمة (اختياري)')}</Label>
            <Textarea value={requirementsNote} onChange={(e) => setRequirementsNote(e.target.value)} rows={3} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveReqsOpen(false)}>{t('Cancel', 'إلغاء')}</Button>
            <Button onClick={handleApproveRequirements} disabled={actions.isLoading}>{t('Confirm', 'اعتماد')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Request Info Dialog */}
      <Dialog open={requestInfoOpen} onOpenChange={setRequestInfoOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('Request Additional Info / Documents', 'طلب بيانات أو مستندات إضافية')}</DialogTitle>
            <DialogDescription>
              {t('Moves status to Info Required and notifies the provider.', 'يغيّر حالة الطلب إلى مطلوب استكمال بيانات ويُرسل إشعاراً لمقدم الخدمة.')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label>{t('Message to Provider *', 'الرسالة المطلوبة لمقدم الخدمة *')}</Label>
            <Textarea
              value={infoMessage}
              onChange={(e) => setInfoMessage(e.target.value)}
              rows={4}
              placeholder={t('Specify the missing clarification or document replacement...', 'وضح البيانات المطلوب استكمالها أو المستند البديل...')}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRequestInfoOpen(false)}>{t('Cancel', 'إلغاء')}</Button>
            <Button onClick={handleRequestInfo} disabled={actions.isLoading}>{t('Send Request', 'إرسال الطلب')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Approve Final Dialog */}
      <Dialog open={approveOpen} onOpenChange={setApproveOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('Approve Provider for Service', 'اعتماد مقدم الخدمة للخدمة')}</DialogTitle>
            <DialogDescription>
              {t(
                'Activates Provider-Service access for this service only and notifies the provider.',
                'يفعّل صلاحية تقديم هذه الخدمة فقط لهذا المقدم ويرسل له إشعار الاعتماد.',
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setApproveOpen(false)}>{t('Cancel', 'إلغاء')}</Button>
            <Button className="bg-green-600 text-white hover:bg-green-700" onClick={handleApproveApplication} disabled={actions.isLoading}>
              {t('Approve Service Access', 'تأكيد الاعتماد')}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Application Dialog */}
      <Dialog open={rejectOpen} onOpenChange={setRejectOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('Reject Service Application', 'رفض طلب الخدمة')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>{t('Rejection Reason *', 'سبب الرفض *')}</Label>
            <Textarea value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)} rows={4} />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectOpen(false)}>{t('Cancel', 'إلغاء')}</Button>
            <Button variant="destructive" onClick={handleRejectApplication} disabled={actions.isLoading}>{t('Confirm Reject', 'تأكيد الرفض')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Revoke Access Dialog */}
      <Dialog open={revokeOpen} onOpenChange={setRevokeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('Revoke Service Access', 'سحب اعتماد الخدمة')}</DialogTitle>
            <DialogDescription>
              {t('Requires Owner / Super-Admin password confirmation.', 'يتطلب تأكيد كلمة مرور المالك أو السوبر أدمن.')}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>{t('Revocation Reason *', 'سبب السحب *')}</Label>
              <Textarea value={revocationReason} onChange={(e) => setRevocationReason(e.target.value)} rows={3} />
            </div>
            <div className="space-y-1.5">
              <Label>{t('Your Password *', 'كلمة المرور *')}</Label>
              <Input type="password" value={revokePassword} onChange={(e) => setRevokePassword(e.target.value)} />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRevokeOpen(false)}>{t('Cancel', 'إلغاء')}</Button>
            <Button variant="destructive" onClick={handleRevokeApplication} disabled={actions.isLoading}>{t('Confirm Revoke', 'سحب الاعتماد')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Reject Document Dialog */}
      <Dialog open={Boolean(rejectDocId)} onOpenChange={(o) => !o && setRejectDocId(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t('Reject Document & Request Replacement', 'رفض المستند وطلب نسخة بديلة')}</DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Label>{t('Reason for Rejection *', 'سبب رفض المستند *')}</Label>
            <Textarea
              value={docRejectionReason}
              onChange={(e) => setDocRejectionReason(e.target.value)}
              rows={3}
              placeholder={t('e.g., Document expired or image unreadable...', 'مثال: المستند منتهي الصلاحية أو غير واضح...')}
            />
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setRejectDocId(null)}>{t('Cancel', 'إلغاء')}</Button>
            <Button variant="destructive" onClick={handleRejectDoc} disabled={actions.isLoading}>{t('Reject Document', 'رفض المستند')}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
