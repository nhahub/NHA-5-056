/**
 * src/features/bookings/components/BookingDetail.tsx
 * ------------------------------------------------------------------
 * Detailed view of a single booking with all information.
 * Lifecycle interventions require scoped permission and password reauthentication.
 */

'use client'
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'

import { useState } from 'react'
import { Calendar, Clock, User, CreditCard, Phone, AlertCircle, CheckCircle, XCircle, type LucideIcon } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAccess } from '@/hooks/useAccess'
import { formatDate, formatPiastres, formatDateTimeFull } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useAcknowledgeVisitReviewMutation, useOverrideVisitStartMutation, useResolveVisitDisputeMutation } from '../api/endpoints'
import type { BookingDetail, VisitReviewFlag } from '../types'
import {
  getBookingStatusLabel,
  getBookingStatusBadgeClass,
  getPaymentStatusLabel,
  getPaymentStatusBadgeClass,
  getBookingSourceLabel,
  getCancelledByLabel,
  type BookingStatus,
} from '../types'

interface BookingDetailDialogProps {
  booking: BookingDetail | null
  onClose: () => void
}

const statusIcons: Record<BookingStatus, typeof Calendar> = {
  pending_provider: Clock,
  pending_payment: Clock,
  confirmed: CheckCircle,
  upcoming: Calendar,
  provider_on_the_way: Clock,
  arrived: CheckCircle,
  in_progress: AlertCircle,
  completed: CheckCircle,
  rated: CheckCircle,
  provider_rejected: XCircle,
  cancelled: XCircle,
}

export function BookingDetailDialog({ booking, onClose }: BookingDetailDialogProps) {
  const { text: adminText, locale } = useAdminTextLocale()

  const StatusIcon = booking ? statusIcons[booking.status] || Calendar : Calendar

  return (
    <Dialog open={Boolean(booking)} onOpenChange={(open) => { if (!open) onClose() }}>
      {booking && (
        <DialogContent className="max-w-4xl max-h-[90dvh] overflow-y-auto max-sm:top-auto max-sm:bottom-0 max-sm:translate-y-0 max-sm:w-full max-sm:max-w-none max-sm:rounded-b-none max-sm:rounded-t-2xl max-sm:max-h-[85dvh]">
          <Card className="border-none shadow-none">
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <DialogTitle className="text-xl">{adminText("Booking Details")}</DialogTitle>
                <DialogDescription>{adminText("Booking ID:") + " "}<span className="font-mono">{booking.id}</span></DialogDescription>
              </div>
            </CardHeader>
            <CardContent className="space-y-6">
              {/* Status Header */}
              <div className="flex flex-wrap items-center gap-4 p-4 bg-muted/50 rounded-lg">
                <div className="flex items-center gap-3 p-3 bg-background rounded-lg border">
                  <StatusIcon className="h-8 w-8 text-primary" />
                  <div>
                    <div className="text-sm text-muted-foreground">{adminText("Status")}</div>
                    <Badge className={getBookingStatusBadgeClass(booking.status)}>{adminText(getBookingStatusLabel(booking.status))}</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-background rounded-lg border">
                  <CreditCard className="h-8 w-8 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">{adminText("Source")}</div>
                    <Badge variant="outline">{adminText(getBookingSourceLabel(booking.source))}</Badge>
                  </div>
                </div>
                <div className="flex items-center gap-3 p-3 bg-background rounded-lg border">
                  <Calendar className="h-8 w-8 text-muted-foreground" />
                  <div>
                    <div className="text-sm text-muted-foreground">{adminText("Payment")}</div>
                    <Badge className={getPaymentStatusBadgeClass(booking.paymentStatus)}>
                      {adminText(getPaymentStatusLabel(booking.paymentStatus))}
                    </Badge>
                  </div>
                </div>
              </div>

              <Separator />

              {/* Core Info Grid */}
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <InfoCard icon={Calendar} label={adminText("Scheduled")} value={formatDate(booking.scheduledAt, { hour: '2-digit', minute: '2-digit' })} />
                <InfoCard icon={Clock} label={adminText("Duration")} value={adminText("{p0} minutes", {p0: String(booking.durationMinutes)})} />
                <InfoCard icon={CreditCard} label={adminText("Price")} value={adminText("{p0} EGP", {p0: String(booking.price.toLocaleString())})} />
                <InfoCard icon={Calendar} label={adminText("Created")} value={formatDate(booking.createdAt, { hour: '2-digit', minute: '2-digit' })} />
                {booking.completedAt && (
                  <InfoCard icon={CheckCircle} label={adminText("Completed")} value={formatDateTimeFull(booking.completedAt)} />
                )}
                {booking.cancelledBy && (
                  <InfoCard
                    icon={XCircle}
                    label={adminText("Cancelled By")}
                    value={getCancelledByLabel(booking.cancelledBy)}
                    className="text-destructive"
                  />
                )}
              </div>

              <Separator />

              {/* Patient Section */}
              <SectionCard title={adminText("Patient")} icon={User}>
                <div className="grid gap-3 md:grid-cols-2">
                  <DetailRow label={adminText("Name")} value={booking.patient?.fullName || '—'} />
                  {booking.patient?.phoneMasked && (
                    <DetailRow label={adminText("Phone")} value={booking.patient.phoneMasked} icon={Phone} />
                  )}
                  <DetailRow label={adminText("ID")} value={booking.patient?.id || '—'} className="font-mono text-sm" />
                </div>
              </SectionCard>

              {/* Provider Section */}
              <SectionCard title={adminText("Provider")} icon={User}>
                <div className="grid gap-3 md:grid-cols-2">
                  <DetailRow label={adminText("Name")} value={booking.provider?.fullName || '—'} />
                  {booking.provider?.phoneMasked && (
                    <DetailRow label={adminText("Phone")} value={booking.provider.phoneMasked} icon={Phone} />
                  )}
                  <DetailRow label={adminText("ID")} value={booking.provider?.id || '—'} className="font-mono text-sm" />
                </div>
              </SectionCard>

              {/* Service Section */}
              <SectionCard title={adminText("Service")} icon={CreditCard}>
                <div className="grid gap-3 md:grid-cols-2">
                  <DetailRow label={adminText("Catalog")} value={(locale === "ar" ? booking.catalog?.nameAr || booking.catalog?.nameEn : booking.catalog?.nameEn || booking.catalog?.nameAr) || booking.catalog?.code || '—'} />
                  <DetailRow label={adminText("Code")} value={booking.catalog?.code || '—'} className="font-mono" />
                  {booking.service && (
                    <DetailRow label={adminText("Service Title")} value={(locale === "ar" ? booking.service.titleAr || booking.service.titleEn : booking.service.titleEn || booking.service.titleAr) || "—"} />
                  )}
                  <DetailRow label={adminText("Catalog ID")} value={booking.catalog?.id || '—'} className="font-mono text-sm" />
                </div>
              </SectionCard>

              {/* Booking Details */}
              <SectionCard title={adminText("Booking Details")} icon={Calendar}>
                <div className="grid gap-3 md:grid-cols-2">
                  <DetailRow label={adminText("Delivery Mode")} value={adminText(booking.deliveryMode)} />
                  <DetailRow label={adminText("Payment Method")} value={adminText(booking.paymentMethod)} />
                  {booking.proposedScheduledAt && (
                    <DetailRow label={adminText("Proposed Time")} value={formatDateTimeFull(booking.proposedScheduledAt)} />
                  )}
                  {booking.proposalExpiresAt && (
                    <DetailRow label={adminText("Proposal Expires")} value={formatDateTimeFull(booking.proposalExpiresAt)} />
                  )}
                  {booking.reminderOneSentAt && (
                    <DetailRow label={adminText("Reminder 1 Sent")} value={formatDateTimeFull(booking.reminderOneSentAt)} />
                  )}
                  {booking.reminderTwoSentAt && (
                    <DetailRow label={adminText("Reminder 2 Sent")} value={formatDateTimeFull(booking.reminderTwoSentAt)} />
                  )}
                </div>
              </SectionCard>

              <VisitLifecycleSection booking={booking} />

              {/* Commission Entry */}
              {booking.commissionEntry && (
                <SectionCard title={adminText("Commission Entry")} icon={CreditCard}>
                  <div className="grid gap-3 md:grid-cols-2">
                    <DetailRow label={adminText("Amount")} value={formatPiastres(booking.commissionEntry.amount)} className="text-destructive" />
                    <DetailRow label={adminText("Balance After")} value={formatPiastres(booking.commissionEntry.balanceAfter)} />
                    <DetailRow label={adminText("Rate")} value={`${(booking.commissionEntry.rate ?? 0) * 100}%`} />
                    <DetailRow label={adminText("Booking Price")} value={adminText("{p0} EGP", {p0: String((booking.commissionEntry.bookingPrice ?? 0).toLocaleString())})} />
                    <DetailRow label={adminText("Created")} value={formatDateTimeFull(booking.commissionEntry.createdAt)} />
                  </div>
                </SectionCard>
              )}

              {/* Rejection/Cancellation Reasons */}
              {(booking.cancelReason || booking.rejectionReason) && (
                <SectionCard title={adminText("Notes")} icon={AlertCircle} variant="destructive">
                  {booking.cancelReason && (
                    <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md">
                      <p className="font-medium text-destructive mb-1">{adminText("Cancellation Reason")}</p>
                      <p className="text-sm">{booking.cancelReason}</p>
                      <p className="text-xs text-muted-foreground mt-1">{adminText("Cancelled by") + " "}{adminText(getCancelledByLabel(booking.cancelledBy))}</p>
                    </div>
                  )}
                  {booking.rejectionReason && (
                    <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-md">
                      <p className="font-medium text-destructive mb-1">{adminText("Rejection Reason")}</p>
                      <p className="text-sm">{booking.rejectionReason}</p>
                    </div>
                  )}
                </SectionCard>
              )}
            </CardContent>
          </Card>
        </DialogContent>
      )}
    </Dialog>
  )
}

function VisitLifecycleSection({ booking }: { booking: BookingDetail }) {
  const { t } = useAdminTextLocale()
  const { hasPermission } = useAccess()
  const [overrideStart, overrideState] = useOverrideVisitStartMutation()
  const [resolveDispute, resolveState] = useResolveVisitDisputeMutation()
  const [acknowledgeReview, acknowledgeState] = useAcknowledgeVisitReviewMutation()
  const [reviewNote, setReviewNote] = useState('')
  const [startReason, setStartReason] = useState('')
  const [startPassword, setStartPassword] = useState('')
  const [resolutionReason, setResolutionReason] = useState('')
  const [resolutionPassword, setResolutionPassword] = useState('')
  const [error, setError] = useState('')

  const canOverrideStart = hasPermission('booking_verification_override')
    && ['confirmed', 'upcoming', 'provider_on_the_way', 'arrived'].includes(booking.status)
    && (booking.paymentMethod === 'cash' || booking.paymentStatus === 'paid_simulation')
  const canResolveDispute = hasPermission('booking_completion_review')
    && booking.visitDispute?.status === 'open'
  const reviewFlags = visitReviewFlagsOf(booking)
  const reviewOpen = booking.visitDurationReviewRequired === true && !booking.visitReview?.reviewedAt
  const canAcknowledgeReview = hasPermission('booking_completion_review') && booking.status === 'completed' && reviewOpen

  async function submitReviewNote(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      await acknowledgeReview({ id: booking.id, note: reviewNote.trim() }).unwrap()
      setReviewNote('')
    } catch (requestError) {
      setError(getInterventionError(requestError, t, t('Unable to save the visit review.', 'تعذر حفظ مراجعة الزيارة.')))
    }
  }

  async function submitStartOverride(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setError('')
    try {
      await overrideStart({
        id: booking.id,
        reason: startReason.trim(),
        currentPassword: startPassword,
      }).unwrap()
      setStartReason('')
      setStartPassword('')
    } catch (requestError) {
      setError(getInterventionError(requestError, t, t('Unable to override visit verification.', 'تعذر تجاوز التحقق من الزيارة.')))
    }
  }

  async function submitDisputeDecision(decision: 'resolve' | 'dismiss') {
    setError('')
    try {
      await resolveDispute({
        id: booking.id,
        decision,
        reason: resolutionReason.trim(),
        currentPassword: resolutionPassword,
      }).unwrap()
      setResolutionReason('')
      setResolutionPassword('')
    } catch (requestError) {
      setError(getInterventionError(requestError, t, t('Unable to resolve the visit report.', 'تعذر حسم بلاغ الزيارة.')))
    }
  }

  return (
    <SectionCard title={t('Visit lifecycle', 'سجل الزيارة')} icon={Clock}>
      <div className="space-y-5">
        <div className="grid gap-3 md:grid-cols-2">
          <DetailRow label={t('Visit started', 'بدء الزيارة')} value={booking.visitStartedAt ? formatDateTimeFull(booking.visitStartedAt) : '—'} />
          <DetailRow label={t('Visit ended', 'انتهاء الزيارة')} value={booking.visitEndedAt ? formatDateTimeFull(booking.visitEndedAt) : '—'} />
          <DetailRow
            label={t('Actual duration', 'المدة الفعلية')}
            value={typeof booking.actualVisitDurationSeconds === 'number'
              ? t('{p0} minutes', '{p0} دقيقة').replace('{p0}', String(Math.round(booking.actualVisitDurationSeconds / 60)))
              : '—'}
          />
          <DetailRow
            label={t('Completion method', 'طريقة الإكمال')}
            value={booking.completionMethod
              ? lifecycleLabel(booking.completionMethod, t)
              : booking.completionRequest?.completionMethod
                ? lifecycleLabel(booking.completionRequest.completionMethod, t)
                : '—'}
          />
          {booking.visitDispute && (
            <>
              <DetailRow
                label={t('Patient report status', 'حالة بلاغ المريض')}
                value={t(booking.visitDispute.status === 'open' ? 'Open' : 'Reviewed', booking.visitDispute.status === 'open' ? 'مفتوح' : 'تمت المراجعة')}
              />
              <DetailRow label={t('Patient problem report', 'بلاغ المريض')} value={booking.visitDispute.reason} />
              <DetailRow label={t('Report submitted', 'تاريخ البلاغ')} value={formatDateTimeFull(booking.visitDispute.reportedAt)} />
              {booking.visitDispute.resolvedAt && (
                <DetailRow label={t('Report reviewed', 'تاريخ مراجعة البلاغ')} value={formatDateTimeFull(booking.visitDispute.resolvedAt)} />
              )}
              {booking.visitDispute.resolutionReason && (
                <DetailRow label={t('Admin resolution reason', 'سبب قرار الإدارة')} value={booking.visitDispute.resolutionReason} />
              )}
            </>
          )}
          {booking.completionRequest && (
            <>
              <DetailRow
                label={t('Historical completion request', 'سجل طلب الإكمال السابق')}
                value={booking.completionRequest.status
                  ? lifecycleLabel(booking.completionRequest.status, t)
                  : '—'}
              />
              <DetailRow label={t('Historical request date', 'تاريخ طلب الإكمال السابق')} value={formatDateTimeFull(booking.completionRequest.requestedAt)} />
              <DetailRow label={t('Historical deadline', 'المهلة السابقة المسجلة')} value={formatDateTimeFull(booking.completionRequest.deadlineAt)} />
              {booking.completionRequest.disputeReason && (
                <DetailRow label={t('Historical patient report', 'بلاغ المريض السابق')} value={booking.completionRequest.disputeReason} />
              )}
              {booking.completionRequest.resolutionReason && (
                <DetailRow label={t('Admin resolution reason', 'سبب قرار الإدارة')} value={booking.completionRequest.resolutionReason} />
              )}
            </>
          )}
        </div>

        {booking.visitDurationReviewRequired && (
          <div
            className={cn(
              'flex items-start gap-2 rounded-lg border p-3 text-sm',
              reviewOpen
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-900 dark:text-amber-200'
                : 'border-emerald-500/30 bg-emerald-500/10 text-emerald-900 dark:text-emerald-200',
            )}
          >
            {reviewOpen ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> : <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />}
            <div className="min-w-0 space-y-1">
              <p className="font-medium">
                {reviewOpen
                  ? t('This visit is waiting for a review. Completion was not blocked.', 'الزيارة دي منتظرة مراجعة. الإكمال ماتمنعش.')
                  : t('Visit review completed', 'تمت مراجعة الزيارة')}
              </p>
              {reviewFlags.length > 0 && (
                <ul className="list-disc ps-5">
                  {reviewFlags.map((flag) => <li key={flag}>{reviewFlagLabel(flag, t)}</li>)}
                </ul>
              )}
              {booking.visitReview && (
                <p className="text-xs opacity-90">
                  {formatDateTimeFull(booking.visitReview.reviewedAt)} · {booking.visitReview.note}
                </p>
              )}
            </div>
          </div>
        )}

        {canAcknowledgeReview && (
          <form onSubmit={submitReviewNote} className="space-y-3 rounded-lg border p-4">
            <h4 className="font-semibold">{t('Close the visit review', 'إنهاء مراجعة الزيارة')}</h4>
            <p className="text-sm text-muted-foreground">{t('Write what you checked. The note is kept in the visit history.', 'اكتب اللي راجعته. الملاحظة بتتحفظ في سجل الزيارة.')}</p>
            <label className="block space-y-1 text-sm">
              <span>{t('Review note (10–1000 characters)', 'ملاحظة المراجعة (من 10 إلى 1000 حرف)')}</span>
              <Textarea required minLength={10} maxLength={1000} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} />
            </label>
            <Button type="submit" disabled={acknowledgeState.isLoading || reviewNote.trim().length < 10}>
              {acknowledgeState.isLoading ? t('Processing…', 'جارٍ التنفيذ…') : t('Mark as reviewed', 'تمت المراجعة')}
            </Button>
          </form>
        )}

        {booking.visitVerificationHistory.length > 0 && (
          <div>
            <h4 className="mb-2 text-sm font-semibold">{t('Verification and completion history', 'سجل التحقق والإكمال')}</h4>
            <ol className="space-y-2 border-s ps-4">
              {booking.visitVerificationHistory.map((entry, index) => (
                <li key={`${entry.action}-${entry.verifiedAt}-${index}`} className="text-sm">
                  <div className="font-medium">{lifecycleLabel(entry.action, t)} · {lifecycleLabel(entry.method, t)}</div>
                  <div className="text-xs text-muted-foreground">
                    {formatDateTimeFull(entry.verifiedAt)} · {lifecycleLabel(entry.actorRole, t)}
                    {entry.reason ? ` · ${entry.reason}` : ''}
                  </div>
                </li>
              ))}
            </ol>
          </div>
        )}

        {canOverrideStart && (
          <form onSubmit={submitStartOverride} className="space-y-3 rounded-lg border p-4">
            <h4 className="font-semibold">{t('Override visit-start verification', 'تجاوز التحقق من بدء الزيارة')}</h4>
            <p className="text-sm text-muted-foreground">{t('Use only when verification cannot be completed. This action is recorded in the booking history.', 'استخدم هذا الإجراء فقط عند تعذر التحقق، وسيُسجل في سجل الزيارة.')}</p>
            <label className="block space-y-1 text-sm">
              <span>{t('Reason (10–1000 characters)', 'السبب (من 10 إلى 1000 حرف)')}</span>
              <Textarea required minLength={10} maxLength={1000} value={startReason} onChange={(event) => setStartReason(event.target.value)} />
            </label>
            <label className="block space-y-1 text-sm">
              <span>{t('Current password', 'كلمة المرور الحالية')}</span>
              <Input required type="password" autoComplete="current-password" value={startPassword} onChange={(event) => setStartPassword(event.target.value)} />
            </label>
            <Button type="submit" disabled={overrideState.isLoading || startReason.trim().length < 10 || !startPassword}>
              {overrideState.isLoading ? t('Processing…', 'جارٍ التنفيذ…') : t('Override and start visit', 'تجاوز التحقق وبدء الزيارة')}
            </Button>
          </form>
        )}

        {canResolveDispute && (
          <div className="space-y-3 rounded-lg border border-amber-500/30 p-4">
            <h4 className="font-semibold">{t('Resolve patient visit report', 'حسم بلاغ المريض عن الزيارة')}</h4>
            <label className="block space-y-1 text-sm">
              <span>{t('Decision reason (10–1000 characters)', 'سبب القرار (من 10 إلى 1000 حرف)')}</span>
              <Textarea required minLength={10} maxLength={1000} value={resolutionReason} onChange={(event) => setResolutionReason(event.target.value)} />
            </label>
            <label className="block space-y-1 text-sm">
              <span>{t('Current password', 'كلمة المرور الحالية')}</span>
              <Input required type="password" autoComplete="current-password" value={resolutionPassword} onChange={(event) => setResolutionPassword(event.target.value)} />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button type="button" disabled={resolveState.isLoading || resolutionReason.trim().length < 10 || !resolutionPassword} onClick={() => void submitDisputeDecision('resolve')}>
                {t('Resolve report', 'حسم البلاغ')}
              </Button>
              <Button type="button" variant="outline" disabled={resolveState.isLoading || resolutionReason.trim().length < 10 || !resolutionPassword} onClick={() => void submitDisputeDecision('dismiss')}>
                {t('Dismiss report', 'إغلاق البلاغ')}
              </Button>
            </div>
          </div>
        )}

        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      </div>
    </SectionCard>
  )
}

const REVIEW_FLAG_ORDER: VisitReviewFlag[] = ['auto_closed', 'under_10_minutes', 'over_twice_estimate', 'started_off_schedule']

function visitReviewFlagsOf(booking: BookingDetail): VisitReviewFlag[] {
  const flags = booking.visitReviewFlags?.length
    ? booking.visitReviewFlags
    : booking.visitDurationReviewReason ? [booking.visitDurationReviewReason] : []
  return REVIEW_FLAG_ORDER.filter((flag) => flags.includes(flag))
}

function reviewFlagLabel(flag: VisitReviewFlag, t: (en: string, ar: string) => string): string {
  switch (flag) {
    case 'under_10_minutes': return t('Lasted less than 10 minutes', 'مدتها أقل من 10 دقائق')
    case 'over_twice_estimate': return t('Lasted more than twice the expected time', 'مدتها أطول من ضعف المدة المتوقعة')
    case 'auto_closed': return t('Closed automatically after staying open too long', 'أُغلقت تلقائيًا بعد ما فضلت مفتوحة فترة طويلة')
    case 'started_off_schedule': return t('Started more than 2 hours from the booked time', 'بدأت بفرق أكتر من ساعتين عن ميعاد الحجز')
  }
}

function lifecycleLabel(value: string, t: (en: string, ar: string) => string): string {
  const labels: Record<string, [string, string]> = {
    start: ['Start', 'بدء الزيارة'],
    completion_requested: ['Completion requested', 'طلب إكمال الزيارة'],
    completion_confirmed: ['Completion confirmed', 'تأكيد إكمال الزيارة'],
    completion_disputed: ['Completion disputed', 'الإبلاغ عن مشكلة'],
    auto_completed: ['Automatically completed', 'إكمال تلقائي'],
    dispute_resolved: ['Dispute resolved', 'حسم النزاع'],
    visit_completed: ['Visit completed', 'اكتملت الزيارة'],
    provider_end_visit: ['Provider ended visit', 'إنهاء مقدم الخدمة للزيارة'],
    visit_auto_closed: ['Closed automatically', 'إغلاق تلقائي'],
    system_auto_close: ['Safety close after a long open visit', 'إغلاق أمان بعد زيارة مفتوحة طويلًا'],
    system_legacy_finalize: ['Finalized from the earlier completion step', 'إكمال من خطوة الإنهاء السابقة'],
    visit_review_completed: ['Visit review completed', 'تمت مراجعة الزيارة'],
    problem_reported: ['Patient reported a problem', 'أبلغ المريض عن مشكلة'],
    problem_report_resolved: ['Patient report reviewed', 'تمت مراجعة بلاغ المريض'],
    qr: ['QR code', 'رمز QR'],
    manual: ['Manual code', 'رمز يدوي'],
    admin_review: ['Admin review', 'مراجعة الإدارة'],
    provider_request: ['Provider request', 'طلب مقدم الخدمة'],
    patient_confirmation: ['Patient confirmation', 'تأكيد المريض'],
    patient_report: ['Patient report', 'بلاغ المريض'],
    automatic_timeout: ['Automatic after 24 hours', 'تلقائي بعد 24 ساعة'],
    patient: ['Patient', 'المريض'],
    provider: ['Provider', 'مقدم الخدمة'],
    admin: ['Administrator', 'مسؤول الإدارة'],
    system: ['System', 'النظام'],
  }
  const label = labels[value]
  return label ? t(label[0], label[1]) : value.replace(/_/g, ' ')
}

function getInterventionError(error: unknown, t: (en: string, ar: string) => string, fallback: string): string {
  if (typeof error === 'object' && error !== null && 'data' in error) {
    const data = error.data
    if (typeof data === 'object' && data !== null && 'statusCode' in data && typeof data.statusCode === 'number') {
      if (data.statusCode === 401) return t('Reauthentication failed. Check your current password.', 'فشل التحقق من كلمة المرور الحالية.')
      if (data.statusCode === 403) return t('You do not have permission to perform this action.', 'ليست لديك صلاحية تنفيذ هذا الإجراء.')
      if (data.statusCode === 404) return t('This booking is no longer available.', 'هذا الحجز لم يعد متاحًا.')
      if (data.statusCode === 409) return t('The booking changed. Refresh and review its current state.', 'تغيرت حالة الحجز. حدّث الصفحة وراجع حالته الحالية.')
      if (data.statusCode >= 500) return t('The booking service is unavailable. Try again shortly.', 'خدمة الحجوزات غير متاحة. حاول مرة أخرى بعد قليل.')
    }
  }
  return fallback
}

// Helper Components
interface InfoCardProps {
  icon: LucideIcon
  label: string
  value: string
  className?: string
}

function InfoCard({ icon: Icon, label, value, className }: InfoCardProps) {
  return (
    <div className="p-3 bg-muted/30 rounded-lg">
      <div className="flex items-center gap-2 text-sm text-muted-foreground mb-1">
        <Icon className="h-4 w-4" />
        <span>{label}</span>
      </div>
      <div className={cn('font-medium', className)}>{value}</div>
    </div>
  )
}

interface SectionCardProps {
  title: string
  icon: LucideIcon
  children: React.ReactNode
  variant?: 'default' | 'destructive'
}

function SectionCard({ title, icon: Icon, children, variant = 'default' }: SectionCardProps) {
  const borderColor = variant === 'destructive' ? 'border-destructive/20' : 'border-border'
  const bgColor = variant === 'destructive' ? 'bg-destructive/5' : 'bg-card'

  return (
    <Card className={`${bgColor} ${borderColor}`}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Icon className="h-5 w-5" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

interface DetailRowProps {
  label: string
  value: string
  icon?: LucideIcon
  className?: string
}

function DetailRow({ label, value, icon: Icon, className }: DetailRowProps) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-muted-foreground">{label}</span>
      <div className={cn('font-medium', className)}>
        {Icon ? <span className="flex items-center gap-1"><Icon className="h-4 w-4" />{value}</span> : value}
      </div>
    </div>
  )
}
