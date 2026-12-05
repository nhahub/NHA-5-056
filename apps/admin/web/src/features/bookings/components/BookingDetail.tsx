/**
 * src/features/bookings/components/BookingDetail.tsx
 * ------------------------------------------------------------------
 * Detailed view of a single booking with all information.
 * Read-only - no admin actions on bookings.
 */

'use client'
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { Calendar, Clock, User, CreditCard, Phone, AlertCircle, CheckCircle, XCircle, type LucideIcon } from 'lucide-react'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Dialog, DialogContent, DialogTitle, DialogDescription } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { formatDate, formatPiastres, formatDateTimeFull } from '@/lib/format'
import { cn } from '@/lib/utils'
import type { BookingDetail } from '../types'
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
