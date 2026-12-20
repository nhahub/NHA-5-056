import { formatDateTime, formatDateOnly } from '@/lib/format'
/**
 * src/features/patients/components/PatientVerificationDetail.tsx
 * ------------------------------------------------------------------
 * Decision view for one identity verification, laid out for a fast review queue: the two photos the patient sent from
 * the Client app come first, beside the profile details they must match; the decision stays pinned at the bottom with
 * ready-made reasons, and after a decision the page moves on to the next pending submission (`onDecided`).
 */

import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'

import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import {
  AlertCircle,
  Camera,
  CheckCircle,
  CircleCheck,
  Clock,
  CreditCard,
  ExternalLink,
  FileImage,
  FileText,
  History,
  ImageOff,
  Maximize2,
  RefreshCw,
  RotateCcw,
  RotateCw,
  XCircle,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { queryErrorMessage } from '@/lib/queryError';
import { getGenderLabel, getVerificationStatusBadgeClass, useVerificationDetail } from '../hooks/usePatients';
import { IdentityAiReviewPanel } from '@/features/verification/components/IdentityAiReviewPanel';
import { CardReadPanel } from './CardReadPanel';
import type { PatientVerificationPhoto, VerificationActionResult, PatientEvidenceSlot } from '../types';


type VerificationStatus = 'pending' | 'verified' | 'rejected';

const VERIFICATION_STATUS_ICONS: Record<VerificationStatus, LucideIcon> = {
  pending: Clock,
  verified: CheckCircle,
  rejected: XCircle,
};

/**
 * Ready-made reasons for the usual problems. The text is sent to the patient as written, in Arabic (the language the
 * Client app uses with most patients); each chip is labelled in the admin's own language.
 */
const QUICK_REASONS = [
  {
    en: 'ID photo is blurry',
    ar: 'صورة البطاقة غير واضحة',
    text: 'صورة البطاقة مش واضحة. صوّرها تاني في مكان منوّر ومن غير انعكاس.',
  },
  {
    en: 'ID corners are cut off',
    ar: 'أركان البطاقة غير ظاهرة',
    text: 'صورة البطاقة مقصوصة. لازم الأربع أركان يبانوا والكلام كله يتقري.',
  },
  {
    en: 'Selfie is unclear',
    ar: 'الصورة الشخصية غير واضحة',
    text: 'صورة السيلفي مش واضحة. صوّر وشك في مكان منوّر ومن غير نضارة شمس أو كمامة.',
  },
  {
    en: 'Face does not match the ID',
    ar: 'الوجه لا يطابق البطاقة',
    text: 'صورة السيلفي مش مطابقة لصورة البطاقة. ابعت سيلفي ليك انت صاحب البطاقة.',
  },
  {
    en: 'Name does not match the profile',
    ar: 'الاسم لا يطابق الملف',
    text: 'الاسم اللي في البطاقة مش زي الاسم اللي في ملفك. عدّل اسمك في الملف أو ابعت بطاقتك انت.',
  },
  {
    en: 'Not a national ID',
    ar: 'ليست بطاقة رقم قومي',
    text: 'المستند ده مش بطاقة رقم قومي. ابعت صورة وش بطاقة الرقم القومي.',
  },
] as const;

/** What a reviewer confirms before approving; each one has a matching quick reason above. */
const REVIEW_CHECKS = [
  { en: 'The ID is readable and all four corners show', ar: 'البطاقة مقروءة وأركانها الأربعة ظاهرة' },
  { en: 'The name on the ID matches the profile', ar: 'الاسم في البطاقة يطابق الاسم في الملف' },
  { en: 'The face in the selfie matches the ID photo', ar: 'الوجه في الصورة الشخصية يطابق صورة البطاقة' },
] as const;

const REASON_MIN = 5;
const REASON_MAX = 500;

function ageFrom(dateOfBirth: string | null): number | null {
  if (!dateOfBirth) return null;
  const born = new Date(dateOfBirth);
  if (Number.isNaN(born.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - born.getFullYear();
  const months = now.getMonth() - born.getMonth();
  if (months < 0 || (months === 0 && now.getDate() < born.getDate())) age -= 1;
  return age >= 0 ? age : null;
}

// Rows written before the photos had a kind: the old URL, shown as an image.
const photoOf = (photo: PatientVerificationPhoto | undefined, legacyUrl: string | null): PatientVerificationPhoto =>
  photo ?? { url: legacyUrl, kind: legacyUrl ? 'image' : null, expiresIn: null, unavailable: legacyUrl ? null : 'missing' };

/**
 * Status indicator that pairs the colored badge with a leading icon and a
 * tooltip, so the status is readable without relying on color alone.
 */
function VerificationStatusBadge({ status }: { status: VerificationStatus }) {
  const Icon = VERIFICATION_STATUS_ICONS[status] ?? Clock;
  const { text: adminText } = useAdminTextLocale();
  const label = adminText(status.charAt(0).toUpperCase() + status.slice(1));
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge className={`gap-1 ${getVerificationStatusBadgeClass(status)}`} tabIndex={0}>
          <Icon aria-hidden="true" />
          {label}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Full-size look at one photo, with rotation for IDs photographed sideways. PDFs open in the browser's own viewer.
 */
function PhotoViewer({
  open,
  onOpenChange,
  label,
  photo,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  label: string;
  photo: PatientVerificationPhoto;
}) {
  const { t } = useAdminTextLocale();
  const [turns, setTurns] = useState(0);
  const sideways = Math.abs(turns % 2) === 1;

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) setTurns(0);
        onOpenChange(next);
      }}
    >
      <DialogContent className="max-w-5xl">
        <DialogHeader className="pe-8">
          <DialogTitle>{label}</DialogTitle>
          <DialogDescription>
            {photo.kind === 'pdf'
              ? t('The PDF the patient uploaded.', 'ملف PDF الذي رفعه المريض.')
              : t('Rotate the photo if it was taken sideways.', 'قم بتدوير الصورة إذا كانت ملتقطة بشكل جانبي.')}
          </DialogDescription>
        </DialogHeader>
        <div className="flex h-[70dvh] items-center justify-center overflow-hidden rounded-xl bg-muted/50">
          {photo.kind === 'pdf' ? (
            <iframe src={photo.url ?? undefined} title={label} className="h-full w-full border-0" />
          ) : (
            <img
              src={photo.url ?? undefined}
              alt={label}
              className="object-contain transition-transform duration-200 motion-reduce:transition-none"
              style={{
                transform: `rotate(${turns * 90}deg)`,
                // A sideways image swaps its width and height on screen, so its limits swap too.
                maxWidth: sideways ? '70dvh' : '100%',
                maxHeight: sideways ? 'min(calc(100vw - 5rem), 61rem)' : '100%',
              }}
            />
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          {photo.kind === 'pdf' ? (
            <span />
          ) : (
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setTurns((n) => n - 1)}>
                <RotateCcw aria-hidden="true" />
                {t('Rotate left', 'تدوير لليسار')}
              </Button>
              <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => setTurns((n) => n + 1)}>
                <RotateCw aria-hidden="true" />
                {t('Rotate right', 'تدوير لليمين')}
              </Button>
            </div>
          )}
          {photo.url ? (
            <Button asChild variant="ghost" size="sm" className="gap-1.5">
              <a href={photo.url} target="_blank" rel="noreferrer">
                {t('Open in a new tab', 'فتح في علامة تبويب جديدة')}
                <ExternalLink className="rtl:-scale-x-100" aria-hidden="true" />
              </a>
            </Button>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}

/**
 * One submitted photo, exactly as the patient uploaded it in the Client app: an image, or a PDF shown inline. The link
 * is short-lived, so a photo that stops loading offers a reload (a fresh link) instead of a broken picture.
 */
function SubmittedPhotoCard({
  label,
  hint,
  photo,
  icon: Icon,
  onReload,
  reloading,
}: {
  label: string;
  hint: string;
  photo: PatientVerificationPhoto;
  icon: LucideIcon;
  onReload: () => void;
  reloading: boolean;
}) {
  const { t } = useAdminTextLocale();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const [viewerOpen, setViewerOpen] = useState(false);
  const broken = Boolean(photo.url) && failedUrl === photo.url;

  const problem = !photo.url
    ? photo.unavailable === 'storage_not_configured'
      ? t('File storage (R2) is not configured on the admin server.', 'تخزين الملفات (R2) غير مُهيأ على خادم الإدارة.')
      : photo.unavailable === 'error'
        ? t('The file could not be opened right now.', 'تعذر فتح الملف حاليًا.')
        : t('No file was attached to this submission.', 'لا يوجد ملف مرفق بهذا الطلب.')
    : broken
      ? t('The link expired or the file did not load.', 'انتهت صلاحية الرابط أو تعذر تحميل الملف.')
      : null;

  return (
    <figure className="flex flex-col overflow-hidden rounded-xl border border-border bg-card">
      <figcaption className="flex items-center gap-3 border-b border-border px-4 py-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <span className="min-w-0">
          <span className="block truncate text-sm font-semibold text-foreground">{label}</span>
          <span className="block truncate text-xs text-muted-foreground">{hint}</span>
        </span>
      </figcaption>

      {problem ? (
        <div className="flex h-72 flex-col items-center justify-center gap-3 bg-muted/30 px-6 text-center">
          <ImageOff className="h-7 w-7 text-muted-foreground" aria-hidden="true" />
          <p className="max-w-xs text-sm text-muted-foreground">{problem}</p>
          {photo.unavailable !== 'missing' ? (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="gap-1.5"
              onClick={() => {
                setFailedUrl(null);
                onReload();
              }}
              disabled={reloading}
            >
              <RefreshCw className={reloading ? 'animate-spin' : undefined} aria-hidden="true" />
              {t('Reload the file', 'إعادة تحميل الملف')}
            </Button>
          ) : null}
        </div>
      ) : photo.kind === 'pdf' ? (
        <iframe
          src={photo.url ?? undefined}
          title={label}
          className="h-72 w-full border-0 bg-muted/30"
          onError={() => setFailedUrl(photo.url)}
        />
      ) : (
        <button
          type="button"
          onClick={() => setViewerOpen(true)}
          className="group relative block h-72 w-full cursor-zoom-in bg-muted/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          aria-label={t(`Enlarge ${label}`, `تكبير ${label}`)}
        >
          <img
            src={photo.url ?? undefined}
            alt={label}
            className="h-full w-full object-contain"
            onError={() => setFailedUrl(photo.url)}
          />
          <span className="pointer-events-none absolute bottom-3 end-3 flex items-center gap-1.5 rounded-full bg-background/90 px-2.5 py-1 text-xs font-medium text-foreground opacity-0 shadow-sm transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
            {t('Enlarge', 'تكبير')}
          </span>
        </button>
      )}

      {!problem && photo.url ? (
        <div className="mt-auto flex items-center justify-between gap-2 border-t border-border px-4 py-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            {photo.kind === 'pdf' ? (
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <FileImage className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {photo.kind === 'pdf' ? t('PDF file', 'ملف PDF') : t('Image', 'صورة')}
          </span>
          <span className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setViewerOpen(true)}
              className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
            >
              <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
              {photo.kind === 'pdf' ? t('Full screen', 'ملء الشاشة') : t('Enlarge and rotate', 'تكبير وتدوير')}
            </button>
            <a
              href={photo.url}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium text-foreground hover:underline"
            >
              {t('New tab', 'علامة تبويب جديدة')}
              <ExternalLink className="h-3.5 w-3.5 rtl:-scale-x-100" aria-hidden="true" />
            </a>
          </span>
        </div>
      ) : null}

      {photo.url ? <PhotoViewer open={viewerOpen} onOpenChange={setViewerOpen} label={label} photo={photo} /> : null}
    </figure>
  );
}

interface PatientVerificationDetailProps {
  verificationId: string;
  onClose: () => void;
  onApprove: (id: string) => Promise<VerificationActionResult>;
  onReject: (id: string, reason: string, keepSlots?: PatientEvidenceSlot[]) => Promise<VerificationActionResult>;
  /** Called after a successful decision, in place of `onClose`, so the page can open the next pending submission. */
  onDecided?: (id: string) => void;
  /** Name of the pending submission that opens after this decision; `null` when this is the last one. */
  nextLabel?: string | null;
}

export function PatientVerificationDetail({
  verificationId,
  onClose,
  onApprove,
  onReject,
  onDecided,
  nextLabel,
}: PatientVerificationDetailProps) {
  const { text: adminText, t } = useAdminTextLocale();

  const { verification, patient, user, history, isLoading, isFetching, error, refetch } = useVerificationDetail(verificationId);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [keepSlots, setKeepSlots] = useState<PatientEvidenceSlot[]>([]);
  const eligibleSlots = verification?.retainableSlots ?? [];
  const maxKeep = verification?.backRequired ? 2 : 1;
  const keepValid = keepSlots.length <= maxKeep && keepSlots.every(slot => eligibleSlots.includes(slot));
  const [submittingAction, setSubmittingAction] = useState<'approve' | 'reject' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const reasonLength = rejectionReason.trim().length;
  const reasonValid = reasonLength >= REASON_MIN && reasonLength <= REASON_MAX;
  const isSubmitting = submittingAction !== null;

  const finish = (id: string) => (onDecided ? onDecided(id) : onClose());

  const handleApprove = async () => {
    if (!verification || isSubmitting) return;
    setSubmittingAction('approve');
    setActionError(null);
    try {
      const result = await onApprove(verification.id);
      if (result.success) finish(verification.id);
      else setActionError(result.error ?? 'Failed to approve verification');
    } catch (approveError) {
      setActionError(queryErrorMessage(approveError, 'Failed to approve verification'));
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleReject = async () => {
    if (!verification || isSubmitting || !reasonValid || !keepValid) return;
    setSubmittingAction('reject');
    setActionError(null);
    try {
      const result = await onReject(verification.id, rejectionReason.trim(), keepSlots);
      if (result.success) finish(verification.id);
      else setActionError(result.error ?? 'Failed to reject verification');
    } catch (rejectError) {
      setActionError(queryErrorMessage(rejectError, 'Failed to reject verification'));
    } finally {
      setSubmittingAction(null);
    }
  };

  // A chip fills an empty box (or swaps one chip's text for another); next to the admin's own words it adds a line.
  const addReason = (text: string) => {
    setRejectionReason((current) => {
      const trimmed = current.trim();
      if (!trimmed || QUICK_REASONS.some((reason) => reason.text === trimmed)) return text;
      if (trimmed.includes(text)) return current;
      return `${trimmed}\n${text}`.slice(0, REASON_MAX);
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-5" aria-busy="true">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl" />
          <Skeleton className="h-80 w-full rounded-xl" />
        </div>
        <Skeleton className="h-40 w-full rounded-xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-center" role="alert">
        <AlertCircle className="h-8 w-8 text-destructive" />
        <div>
          <h3 className="text-lg font-semibold">{adminText("Unable to load verification")}</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {queryErrorMessage(error, 'Failed to load verification')}
          </p>
        </div>
        <Button variant="outline" onClick={() => void refetch()}>{adminText("Retry")}</Button>
      </div>
    );
  }

  if (!verification) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-2 text-muted-foreground">
        <AlertCircle className="h-8 w-8" />
        <p>{adminText("Verification not found.")}</p>
      </div>
    );
  }

  const isPending = verification.status === 'pending';
  const idPhoto = photoOf(verification.idDocument, verification.idDocumentUrl);
  const selfiePhoto = photoOf(verification.selfie, verification.selfieUrl);
  // An identity is only approved on what the admin actually saw: both photos have to open.
  const backPhoto = photoOf(verification.idBackDocument ?? undefined, null);
  const photosReady = Boolean(idPhoto.url && selfiePhoto.url && (!verification.backRequired || backPhoto.url));
  const attempt = history.length + 1;
  const lastRejected = history.find((item) => item.status === 'rejected' && item.rejectionReason) ?? null;
  const age = ageFrom(patient?.dateOfBirth ?? null);
  const place = [patient?.location.governorate, patient?.location.area].filter(Boolean).join('، ');

  return (
    <div className="space-y-5">
      {/* Who sent it and when */}
      <header className="space-y-1 pe-8">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="min-w-0 truncate text-xl font-semibold text-foreground">
            {patient?.fullName || adminText("Unknown patient")}
          </h3>
          <VerificationStatusBadge status={verification.status} />
          {attempt > 1 ? (
            <Badge variant="outline" className="font-normal">
              {t(`Attempt ${attempt}`, `المحاولة رقم ${attempt}`)}
            </Badge>
          ) : null}
        </div>
        <p className="text-sm text-muted-foreground">
          {t('Sent on', 'أُرسل في')} {formatDateTime(verification.createdAt)}
        </p>
      </header>

      {isPending && lastRejected ? (
        <div className="flex gap-3 rounded-xl border border-yellow-300/70 bg-yellow-50 p-3 text-sm dark:border-yellow-500/30 dark:bg-yellow-900/20">
          <History className="mt-0.5 h-4 w-4 shrink-0 text-yellow-700 dark:text-yellow-400" aria-hidden="true" />
          <div className="min-w-0">
            <p className="font-medium text-foreground">
              {t('Rejected before on', 'رُفض سابقًا في')} {formatDateOnly(lastRejected.createdAt)}
            </p>
            <p className="mt-0.5 text-muted-foreground">{lastRejected.rejectionReason}</p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t('Check that the new photos fix this.', 'تحقق من أن الصور الجديدة تعالج هذه الملاحظة.')}
            </p>
          </div>
        </div>
      ) : null}

      <IdentityAiReviewPanel review={verification.aiReview} onRefresh={() => { void refetch(); }} refreshing={isFetching} />

      {/* The two photos, side by side */}
      <section aria-label={t('Submitted photos', 'الصور المرسلة')} className={cn('grid gap-4 md:grid-cols-2', verification.backRequired && 'xl:grid-cols-3')}>
        <SubmittedPhotoCard
          label={t('National ID photo', 'صورة بطاقة الرقم القومي')}
          hint={t('Front of the national ID', 'الوجه الأمامي لبطاقة الرقم القومي')}
          photo={idPhoto}
          icon={CreditCard}
          onReload={() => { void refetch(); }}
          reloading={isFetching}
        />
        {verification.backRequired ? <SubmittedPhotoCard label={t('National ID back', 'ظهر بطاقة الرقم القومي')} hint={t('Check the back of the national ID', 'راجع ظهر بطاقة الرقم القومي')} photo={backPhoto} icon={CreditCard} onReload={() => { void refetch(); }} reloading={isFetching} /> : null}
        <SubmittedPhotoCard
          label={t('Selfie', 'صورة شخصية (سيلفي)')}
          hint={t('A recent photo of the patient’s face', 'صورة حديثة لوجه المريض')}
          photo={selfiePhoto}
          icon={Camera}
          onReload={() => { void refetch(); }}
          reloading={isFetching}
        />
      </section>

      {/* What was read from the ID photos, beside what the patient submitted */}
      <CardReadPanel read={verification.cardRead} profile={patient ? { dateOfBirth: patient.dateOfBirth, gender: patient.gender } : null} />

      {/* What the photos have to match, and what to look for */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <section className="rounded-xl border border-border bg-card p-4">
          <h4 className="text-sm font-semibold text-foreground">{t('Profile details to match', 'بيانات الملف المطلوب مطابقتها')}</h4>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm sm:grid-cols-3">
            <div className="col-span-2 sm:col-span-3">
              <dt className="text-xs text-muted-foreground">{adminText("Full name")}</dt>
              <dd className="mt-0.5 text-base font-semibold text-foreground">{patient?.fullName || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{adminText("Date of birth")}</dt>
              <dd className="mt-0.5 font-medium">
                {patient?.dateOfBirth ? formatDateOnly(patient.dateOfBirth) : '—'}
                {age !== null ? (
                  <span className="ms-1 font-normal text-muted-foreground">{t(`(${age} years)`, `(${age} سنة)`)}</span>
                ) : null}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{adminText("Gender")}</dt>
              <dd className="mt-0.5 font-medium">{adminText(getGenderLabel(patient?.gender ?? null))}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{adminText("Governorate")}</dt>
              <dd className="mt-0.5 font-medium">{place || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{adminText("Phone")}</dt>
              <dd className="mt-0.5 font-mono" dir="ltr">{user?.phoneMasked || '—'}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">{t('Account', 'الحساب')}</dt>
              <dd className="mt-0.5 font-medium">
                {user ? (user.isActive ? t('Active', 'نشط') : t('Suspended', 'موقوف')) : '—'}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-xl border border-border bg-muted/30 p-4">
          <h4 className="text-sm font-semibold text-foreground">{t('Before you approve', 'قبل الموافقة')}</h4>
          <ul className="mt-3 space-y-2.5 text-sm">
            {REVIEW_CHECKS.map((check) => (
              <li key={check.en} className="flex gap-2">
                <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                <span>{t(check.en, check.ar)}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      {/* The decision, once taken */}
      {!isPending ? (
        <section className="rounded-xl border border-border bg-card p-4">
          <h4 className="text-sm font-semibold text-foreground">{t('Decision', 'القرار')}</h4>
          <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{adminText("Reviewed at")}</dt>
            <dd>{verification.reviewedAt ? formatDateTime(verification.reviewedAt) : '—'}</dd>
            <dt className="text-muted-foreground">{adminText("Reviewed by")}</dt>
            <dd>{verification.reviewedBy?.name || '—'}</dd>
          </dl>
          {verification.rejectionReason ? (
            <div className="mt-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <p className="text-xs font-medium text-destructive">{t('Reason sent to the patient', 'السبب المرسل إلى المريض')}</p>
              <p className="mt-1 whitespace-pre-line">{verification.rejectionReason}</p>
            </div>
          ) : null}
        </section>
      ) : null}

      {/* Earlier submissions from the same patient */}
      {history.length > 0 ? (
        <section className="space-y-2">
          <h4 className="text-sm font-semibold text-foreground">
            {t(`Earlier submissions (${history.length})`, `الطلبات السابقة (${history.length})`)}
          </h4>
          <ul className="divide-y divide-border rounded-xl border border-border">
            {history.map((item) => (
              <li key={item.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                <div className="min-w-0 space-y-1">
                  <VerificationStatusBadge status={item.status} />
                  {item.rejectionReason ? (
                    <p className="text-xs text-muted-foreground">{item.rejectionReason}</p>
                  ) : null}
                </div>
                <span className="shrink-0 text-xs text-muted-foreground">{formatDateOnly(item.createdAt)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {/* The decision bar stays in reach while the photos scroll */}
      {isPending ? (
        <div className="sticky -bottom-6 z-10 -mx-6 -mb-6 space-y-3 border-t border-border bg-card/95 px-6 py-4 backdrop-blur supports-[backdrop-filter]:bg-card/85">
          {actionError ? (
            <div className="rounded-lg border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
              {adminText(actionError)}
            </div>
          ) : null}

          {isRejecting ? (
            <div className="space-y-3">
              <div className="flex items-baseline justify-between gap-3">
                <Label htmlFor="verificationRejectionReason" className="text-sm font-semibold">
                  {t('Why are you rejecting?', 'ما سبب الرفض؟')}
                </Label>
                <span className={cn('text-xs tabular-nums', reasonLength > REASON_MAX ? 'text-destructive' : 'text-muted-foreground')}>
                  {reasonLength}/{REASON_MAX}
                </span>
              </div>
              <div className="flex flex-wrap gap-2">
                {QUICK_REASONS.map((reason) => {
                  const chosen = rejectionReason.includes(reason.text);
                  return (
                    <button
                      key={reason.en}
                      type="button"
                      onClick={() => addReason(reason.text)}
                      aria-pressed={chosen}
                      className={cn(
                        'rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                        chosen
                          ? 'border-destructive/50 bg-destructive/10 text-destructive'
                          : 'border-border bg-background text-foreground hover:bg-muted',
                      )}
                    >
                      {t(reason.en, reason.ar)}
                    </button>
                  );
                })}
              </div>
              {eligibleSlots.length > 0 ? (
                <fieldset className="space-y-2 rounded-xl border bg-muted/30 p-3" disabled={isSubmitting}>
                  <legend className="px-1 text-sm font-semibold">{t('Keep evidence already reviewed', 'الاحتفاظ بالمستندات التي راجعتها')}</legend>
                  <p className="text-xs text-muted-foreground">{t('Select only evidence you personally checked and found suitable for reuse. Unselected items require a new upload. The next submission needs a new full identity decision; reuse may expire.', 'اختر فقط المستندات التي راجعتها بنفسك ووجدتها مناسبة لإعادة الاستخدام. يجب إعادة رفع العناصر غير المحددة. يحتاج الطلب الجديد إلى قرار اعتماد جديد وقد تنتهي صلاحية إعادة الاستخدام.')}</p>
                  {eligibleSlots.map(slot => {
                    const checked = keepSlots.includes(slot);
                    const label = slot === 'idDocument' ? t('ID front','وجه البطاقة') : slot === 'idBackDocument' ? t('ID back','ظهر البطاقة') : t('Selfie','السيلفي');
                    return <label key={slot} className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={checked} disabled={!checked && keepSlots.length >= maxKeep} className="size-4 accent-teal-600" onChange={event => setKeepSlots(previous => event.target.checked ? [...previous,slot] : previous.filter(item => item !== slot))} />
                      {label}
                    </label>;
                  })}
                </fieldset>
              ) : null}
              <Textarea
                id="verificationRejectionReason"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
                placeholder={t('Tell the patient what to fix in the new photos…', 'وضّح للمريض ما يجب تصحيحه في الصور الجديدة…')}
                rows={3}
                maxLength={REASON_MAX}
                autoFocus
                aria-describedby="verificationRejectionReasonHelp"
              />
              <p id="verificationRejectionReasonHelp" className="text-xs text-muted-foreground">
                {t(
                  'The patient sees this message as written and can send new photos right away. Quick reasons are written in Arabic.',
                  'سيرى المريض هذه الرسالة كما هي، ويمكنه إرسال صور جديدة فورًا. الأسباب الجاهزة مكتوبة بالعربية.',
                )}
              </p>
              <div className="flex flex-wrap justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setIsRejecting(false);
                    setKeepSlots([]);
                    setActionError(null);
                  }}
                  disabled={isSubmitting}
                >
                  {t('Back', 'رجوع')}
                </Button>
                <Button variant="destructive" className="gap-2" onClick={handleReject} disabled={isSubmitting || !reasonValid || !keepValid}>
                  <XCircle aria-hidden="true" />
                  {submittingAction === 'reject' ? adminText("Rejecting…") : t('Reject and send the reason', 'رفض وإرسال السبب')}
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3">
              {photosReady ? (
                <p className="text-xs text-muted-foreground">
                  {nextLabel
                    ? t(`Next after this: ${nextLabel}`, `التالي بعد ذلك: ${nextLabel}`)
                    : onDecided
                      ? t('This is the last pending submission on this page.', 'هذا آخر طلب معلق في هذه الصفحة.')
                      : null}
                </p>
              ) : (
                <p className="flex items-center gap-1.5 text-xs font-medium text-destructive">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {t('All required images must be available before approval.', 'يجب أن تكون كل الصور المطلوبة متاحة قبل الموافقة.')}
                </p>
              )}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="gap-2 border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setIsRejecting(true)}
                  disabled={isSubmitting}
                >
                  <XCircle aria-hidden="true" />
                  {adminText("Reject")}
                </Button>
                <Button className="gap-2" onClick={handleApprove} disabled={isSubmitting || !photosReady}>
                  <CheckCircle aria-hidden="true" />
                  {submittingAction === 'approve' ? adminText("Approving…") : t('Approve identity', 'الموافقة على الهوية')}
                </Button>
              </div>
            </div>
          )}
        </div>
      ) : null}
    </div>
  );
}
