import { formatDateTime, formatDateOnly } from '@/lib/format'
/**
 * src/features/patients/components/PatientVerificationDetail.tsx
 * ------------------------------------------------------------------
 * Full decision view for a single identity verification: the submitted photos, the patient and
 * account details, the decision metadata, and the patient's other submissions. Pending items can
 * be approved or rejected from here.
 */

'use client';
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { ArrowLeft, CheckCircle, XCircle, AlertCircle, Camera, Clock, CreditCard, FileImage, User as UserIcon } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip';
import { queryErrorMessage } from '@/lib/queryError';
import { getGenderLabel, getVerificationStatusBadgeClass, useVerificationDetail } from '../hooks/usePatients';
import type { VerificationActionResult } from '../types';

type VerificationStatus = 'pending' | 'verified' | 'rejected';

const VERIFICATION_STATUS_ICONS: Record<VerificationStatus, LucideIcon> = {
  pending: Clock,
  verified: CheckCircle,
  rejected: XCircle,
};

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
 * A single submitted identity document: a titled, consistently sized card with
 * a status chip and a thumbnail that is not clipped or overflowing.
 */
function SubmittedDocumentCard({
  label,
  href,
  src,
  alt,
  status,
  icon: Icon,
}: {
  label: string;
  href: string;
  src: string;
  alt: string;
  status: VerificationStatus;
  icon: LucideIcon;
}) {
  const { text: adminText } = useAdminTextLocale()

  return (
    <figure className="overflow-hidden rounded-lg border border-border bg-card">
      <figcaption className="flex items-center justify-between gap-2 border-b border-border px-3 py-2">
        <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-foreground">
          <Icon className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <span className="truncate">{label}</span>
        </span>
        <VerificationStatusBadge status={status} />
      </figcaption>
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        className="block bg-muted/30"
        aria-label={adminText("Open {p0} in a new tab", {p0: String(label)})}
      >
        <img
          src={src}
          alt={alt}
          className="h-56 w-full object-contain transition-opacity hover:opacity-90"
          loading="lazy"
        />
      </a>
    </figure>
  );
}

interface PatientVerificationDetailProps {
  verificationId: string;
  onClose: () => void;
  onApprove: (id: string) => Promise<VerificationActionResult>;
  onReject: (id: string, reason: string) => Promise<VerificationActionResult>;
}

export function PatientVerificationDetail({
  verificationId,
  onClose,
  onApprove,
  onReject,
}: PatientVerificationDetailProps) {
  const { text: adminText } = useAdminTextLocale()

  const { verification, patient, user, history, isLoading, error, refetch } = useVerificationDetail(verificationId);
  const [isRejecting, setIsRejecting] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');
  const [submittingAction, setSubmittingAction] = useState<'approve' | 'reject' | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const reasonLength = rejectionReason.trim().length;
  const isSubmitting = submittingAction !== null;

  const handleApprove = async () => {
    if (!verification || isSubmitting) return;
    setSubmittingAction('approve');
    setActionError(null);
    try {
      const result = await onApprove(verification.id);
      if (result.success) {
        onClose();
      } else {
        setActionError(result.error ?? 'Failed to approve verification');
      }
    } catch (approveError) {
      setActionError(queryErrorMessage(approveError, 'Failed to approve verification'));
    } finally {
      setSubmittingAction(null);
    }
  };

  const handleReject = async () => {
    if (!verification || isSubmitting || reasonLength < 5 || reasonLength > 500) return;
    setSubmittingAction('reject');
    setActionError(null);
    try {
      const result = await onReject(verification.id, rejectionReason.trim());
      if (result.success) {
        setIsRejecting(false);
        setRejectionReason('');
        onClose();
      } else {
        setActionError(result.error ?? 'Failed to reject verification');
      }
    } catch (rejectError) {
      setActionError(queryErrorMessage(rejectError, 'Failed to reject verification'));
    } finally {
      setSubmittingAction(null);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-2">
          <Skeleton className="h-40 w-full" />
          <Skeleton className="h-40 w-full" />
        </div>
        <Skeleton className="h-64 w-full" />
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

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={onClose} aria-label={adminText("Back")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h3 className="text-2xl font-bold">{patient?.fullName || adminText("Unknown patient")}</h3>
            <p className="text-sm text-muted-foreground">{adminText("Submitted") + " "}{formatDateTime(verification.createdAt)}
            </p>
          </div>
          <VerificationStatusBadge status={verification.status} />
        </div>
        {isPending && !isRejecting && (
          <div className="flex items-center gap-2">
            <Button onClick={handleApprove} disabled={isSubmitting}>
              <CheckCircle className="me-2 h-4 w-4" aria-hidden="true" />
              {submittingAction === 'approve' ? adminText("Approving…") : adminText("Approve")}
            </Button>
            <Button variant="destructive" onClick={() => setIsRejecting(true)} disabled={isSubmitting}>
              <XCircle className="mr-2 h-4 w-4" />{adminText("Reject")}</Button>
          </div>
        )}
      </div>

      {actionError && (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive" role="alert">
          {adminText(actionError)}
        </div>
      )}

      {/* Reject form */}
      {isRejecting && (
        <div className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 space-y-3">
          <Label htmlFor="verificationRejectionReason" className="text-sm font-medium">{adminText("Rejection reason (the patient will see this)")}</Label>
          <Textarea
            id="verificationRejectionReason"
            value={rejectionReason}
            onChange={(e) => setRejectionReason(e.target.value)}
            placeholder={adminText("Explain why the verification is being rejected…")}
            rows={3}
            maxLength={500}
            aria-describedby="verificationRejectionReasonHelp"
          />
          <p id="verificationRejectionReasonHelp" className="text-xs text-muted-foreground">{adminText("Use 5–500 characters.") + " "}{reasonLength}/500
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setIsRejecting(false)} disabled={isSubmitting}>{adminText("Cancel")}</Button>
            <Button
              variant="destructive"
              onClick={handleReject}
              disabled={isSubmitting || reasonLength < 5}
            >
              {submittingAction === 'reject' ? adminText("Rejecting…") : adminText("Confirm rejection")}
            </Button>
          </div>
        </div>
      )}

      {/* Identity + account + decision, grouped into titled sections */}
      <div className="grid gap-4 md:grid-cols-2">
        <section className="space-y-3 rounded-lg border border-border bg-card p-4">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <UserIcon className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{adminText("Identity")}</h4>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{adminText("Full name")}</dt>
            <dd className="font-medium">{patient?.fullName || '—'}</dd>
            <dt className="text-muted-foreground">{adminText("Date of birth")}</dt>
            <dd>{patient?.dateOfBirth ? formatDateOnly(patient.dateOfBirth) : '—'}</dd>
            <dt className="text-muted-foreground">{adminText("Gender")}</dt>
            <dd>{adminText(getGenderLabel(patient?.gender ?? null))}</dd>
            <dt className="text-muted-foreground">{adminText("Governorate")}</dt>
            <dd>{patient?.location.governorate || '—'}</dd>
            <dt className="text-muted-foreground">{adminText("Area")}</dt>
            <dd>{patient?.location.area || '—'}</dd>
            <dt className="text-muted-foreground">{adminText("Identity status")}</dt>
            <dd>
              {patient ? (
                <Badge variant="outline" className="capitalize">
                  {patient.identityStatus}
                </Badge>
              ) : (
                '—'
              )}
            </dd>
          </dl>
        </section>

        <section className="space-y-3 rounded-lg border border-border bg-card p-4">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <FileImage className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{adminText("Account")}</h4>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{adminText("Phone")}</dt>
            <dd className="font-mono">{user?.phoneMasked || '—'}</dd>
            <dt className="text-muted-foreground">{adminText("Account active")}</dt>
            <dd>{user ? (user.isActive ? adminText("Yes") : adminText("No")) : '—'}</dd>
          </dl>
        </section>

        <section className="space-y-3 rounded-lg border border-border bg-card p-4 md:col-span-2">
          <h4 className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Clock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{adminText("Decision & review")}</h4>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted-foreground">{adminText("Reviewed at")}</dt>
            <dd>{verification.reviewedAt ? formatDateTime(verification.reviewedAt) : '—'}</dd>
            <dt className="text-muted-foreground">{adminText("Reviewed by")}</dt>
            <dd>{verification.reviewedBy?.name || '—'}</dd>
          </dl>
          {verification.rejectionReason && (
            <div className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
              <p className="text-xs font-medium text-destructive">{adminText("Rejection reason")}</p>
              <p className="mt-1">{verification.rejectionReason}</p>
            </div>
          )}
        </section>
      </div>

      <Separator />

      {/* Submitted documents */}
      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <FileImage className="h-4 w-4 text-muted-foreground" aria-hidden="true" />{adminText("Submitted documents")}</h3>
        <div className="grid gap-4 sm:grid-cols-2">
          <SubmittedDocumentCard
            label={adminText("ID document")}
            href={verification.idDocumentUrl}
            src={verification.idDocumentUrl}
            alt={adminText("Submitted ID document")}
            status={verification.status}
            icon={CreditCard}
          />
          <SubmittedDocumentCard
            label={adminText("Selfie")}
            href={verification.selfieUrl}
            src={verification.selfieUrl}
            alt={adminText("Submitted selfie")}
            status={verification.status}
            icon={Camera}
          />
        </div>
      </section>

      {/* Submission history */}
      {history.length > 0 && (
        <>
          <Separator />
          <section className="space-y-3">
            <h3 className="text-sm font-semibold">{adminText("Other submissions (")}{history.length})</h3>
            <ul className="space-y-2">
              {history.map((item) => (
                <li
                  key={item.id}
                  className="flex items-center justify-between rounded-md border px-3 py-2 text-sm"
                >
                  <VerificationStatusBadge status={item.status} />
                  <span className="text-muted-foreground">
                    {formatDateOnly(item.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
