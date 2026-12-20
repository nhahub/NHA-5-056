/**
 * src/features/bookings/components/BookingsTable.tsx
 * ------------------------------------------------------------------
 * Bookings data table with filtering, sorting, and pagination.
 * Read-only monitoring - no admin actions on bookings.
 */

'use client'
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState, useCallback } from 'react'
import {
  Search,
  Filter,
  MoreHorizontal,
  Eye,
  Calendar,
  Clock,
  User,
  CreditCard,
  AlertCircle,
  CheckCircle2,
  CalendarClock,
  CheckCircle,
  XCircle,
  Ban,
  Wallet,
  Banknote,
  Loader,
  type LucideIcon,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Tooltip, TooltipTrigger, TooltipContent } from '@/components/ui/tooltip'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator, DropdownMenuLabel } from '@/components/ui/dropdown-menu'
import { Pagination } from '@/components/ui/pagination'
import { formatDate, formatPiastres } from '@/lib/format'
import { cn } from '@/lib/utils'
import {
  type BookingListItem,
  type BookingDetail,
  getBookingStatusLabel,
  getBookingStatusBadgeClass,
  getPaymentStatusLabel,
  getPaymentStatusBadgeClass,
  getBookingSourceLabel,
  getCancelledByLabel,
  type BookingsQueryParams,
  type BookingStatus,
  type BookingSource,
  type PaymentStatus,
} from '../types'

interface BookingsTableProps {
  bookings: BookingListItem[]
  currentPage: number
  total: number
  onPageChange: (page: number) => void
  onFilterChange: (filters: BookingsQueryParams) => void
  initialFilters: BookingsQueryParams
  isLoading: boolean
  onRowClick?: (booking: BookingListItem) => void
}

const bookingStatusIcons: Record<BookingStatus, LucideIcon> = {
  pending_provider: Clock,
  pending_payment: Clock,
  confirmed: CheckCircle2,
  upcoming: CalendarClock,
  provider_on_the_way: Clock,
  arrived: CheckCircle,
  in_progress: Loader,
  completed: CheckCircle,
  rated: CheckCircle,
  provider_rejected: XCircle,
  cancelled: Ban,
}

const paymentStatusIcons: Record<PaymentStatus, LucideIcon> = {
  unpaid: Wallet,
  paid_cash: Banknote,
  paid_simulation: Banknote,
  refunded_simulation: Banknote,
}

export function BookingsTable({
  bookings,
  currentPage,
  total,
  onPageChange,
  onFilterChange,
  initialFilters,
  isLoading,
  onRowClick,
}: BookingsTableProps) {
  const { text: adminText, locale, t } = useAdminTextLocale()

  const [searchQuery, setSearchQuery] = useState('')
  const [statusFilter, setStatusFilter] = useState<BookingStatus | 'all'>(initialFilters.status || 'all')
  const [sourceFilter, setSourceFilter] = useState<BookingSource | 'all'>((initialFilters.source as BookingSource) || 'all')
  const [paymentStatusFilter, setPaymentStatusFilter] = useState<PaymentStatus | 'all'>((initialFilters.paymentStatus as PaymentStatus) || 'all')
  const [dateFrom, setDateFrom] = useState(initialFilters.from || '')
  const [dateTo, setDateTo] = useState(initialFilters.to || '')
  const [visitReviewFilter, setVisitReviewFilter] = useState<'all' | 'pending' | 'reviewed'>(initialFilters.visitReview || 'all')

  const handleFilterChange = useCallback(() => {
    onFilterChange({
      stale: statusFilter === "all" || ["confirmed","upcoming","in_progress"].includes(statusFilter) ? initialFilters.stale : undefined,
      status: statusFilter !== 'all' ? statusFilter : undefined,
      source: sourceFilter !== 'all' ? sourceFilter : undefined,
      paymentStatus: paymentStatusFilter !== 'all' ? paymentStatusFilter : undefined,
      from: dateFrom || undefined,
      to: dateTo || undefined,
      visitReview: visitReviewFilter !== 'all' ? visitReviewFilter : undefined,
      page: 1,
    })
  }, [onFilterChange, initialFilters.stale, statusFilter, sourceFilter, paymentStatusFilter, dateFrom, dateTo, visitReviewFilter])

  const filteredBookings = searchQuery.trim()
    ? bookings.filter((b) => {
        const needle = searchQuery.trim().toLowerCase()
        return (
          b.id.toLowerCase().includes(needle) ||
          (b.patient?.fullName?.toLowerCase().includes(needle) ?? false) ||
          (b.provider?.fullName?.toLowerCase().includes(needle) ?? false) ||
          (b.catalog?.nameAr?.toLowerCase().includes(needle) ?? false) || (b.catalog?.nameEn?.toLowerCase().includes(needle) ?? false) ||
          (b.catalog?.code?.toLowerCase().includes(needle) ?? false)
        )
      })
    : bookings

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const exactMatch = searchQuery.trim()
      ? bookings.find((b) => b.id.toLowerCase() === searchQuery.trim().toLowerCase())
      : undefined
    if (exactMatch && onRowClick) {
      onRowClick(exactMatch)
      return
    }
    handleFilterChange()
  }

  const statusOptions = [
    { value: 'all', label: 'All Statuses' },
    { value: 'pending_provider', label: 'Awaiting Provider' },
    { value: 'pending_payment', label: 'Awaiting simulated payment' },
    { value: 'confirmed', label: 'Confirmed' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'provider_on_the_way', label: 'Provider on the way' },
    { value: 'arrived', label: 'Arrived' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'completed', label: 'Completed' },
    { value: 'rated', label: 'Rated' },
    { value: 'provider_rejected', label: 'Rejected by Provider' },
    { value: 'cancelled', label: 'Cancelled' },
  ]

  const sourceOptions = [
    { value: 'all', label: 'All Sources' },
    { value: 'service', label: 'Service' },
    { value: 'request', label: 'Request' },
    { value: 'direct', label: 'Direct' },
  ]

  const paymentStatusOptions = [
    { value: 'all', label: 'All Payment Statuses' },
    { value: 'unpaid', label: 'Unpaid' },
    { value: 'paid_cash', label: 'Paid (Cash)' },
    { value: 'paid_simulation', label: 'Paid (simulation)' },
    { value: 'refunded_simulation', label: 'Refunded (simulation)' },
  ]

  const sortOptions = [
    { value: 'created_desc', label: 'Newest First' },
    { value: 'scheduled_asc', label: 'Scheduled (Asc)' },
    { value: 'scheduled_desc', label: 'Scheduled (Desc)' },
  ]

  const totalPages = Math.ceil(total / (initialFilters.limit || 20))

  const handleSortChange = useCallback((sort: string) => {
    onFilterChange({ ...initialFilters, sort: sort as BookingsQueryParams['sort'], page: 1 })
  }, [onFilterChange, initialFilters])

  return (
    <Card>
      {initialFilters.stale && <div className="flex flex-wrap items-center gap-2 px-6 pt-4 text-sm"><span>{adminText("Stale bookings only")}</span><Button variant="outline" size="sm" onClick={()=>onFilterChange({...initialFilters,stale:undefined})}>{adminText("Clear stale filter")}</Button></div>}
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-xl">{adminText("Bookings Monitor")}</CardTitle>
        <div className="flex items-center gap-2">
          <Select value={initialFilters.sort || 'created_desc'} onValueChange={handleSortChange}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder={adminText("Sort")} />
            </SelectTrigger>
            <SelectContent>
              {sortOptions.map(opt => (
                <SelectItem key={opt.value} value={opt.value}>
                  {adminText(opt.label)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardHeader>
      <CardContent>
        {/* Filters */}
        <form
          onSubmit={handleSearchSubmit}
          className="mb-6 space-y-4 rounded-lg border border-border bg-muted/30 p-4"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative min-w-0 flex-1 sm:min-w-[220px]">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder={adminText("Search booking ID...")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="ps-10"
                onKeyDown={(e) => e.key === 'Enter' && handleFilterChange()}
              />
            </div>
            <Select value={statusFilter} onValueChange={(value: string) => setStatusFilter(value as BookingStatus | 'all')}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder={adminText("Status")} />
              </SelectTrigger>
              <SelectContent>
                {statusOptions.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {adminText(opt.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={sourceFilter} onValueChange={(value: string) => setSourceFilter(value as BookingSource | 'all')}>
              <SelectTrigger className="w-full sm:w-[160px]">
                <SelectValue placeholder={adminText("Source")} />
              </SelectTrigger>
              <SelectContent>
                {sourceOptions.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {adminText(opt.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={paymentStatusFilter} onValueChange={(value: string) => setPaymentStatusFilter(value as PaymentStatus | 'all')}>
              <SelectTrigger className="w-full sm:w-[180px]">
                <SelectValue placeholder={adminText("Payment")} />
              </SelectTrigger>
              <SelectContent>
                {paymentStatusOptions.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>
                    {adminText(opt.label)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={visitReviewFilter} onValueChange={(value: string) => setVisitReviewFilter(value as 'all' | 'pending' | 'reviewed')}>
              <SelectTrigger className="w-full sm:w-[180px]" aria-label={t('Visit review', 'مراجعة الزيارة')}>
                <SelectValue placeholder={t('Visit review', 'مراجعة الزيارة')} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">{t('All visits', 'كل الزيارات')}</SelectItem>
                <SelectItem value="pending">{t('Needs visit review', 'محتاجة مراجعة')}</SelectItem>
                <SelectItem value="reviewed">{t('Visit reviewed', 'تمت مراجعتها')}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col gap-3 border-t border-border pt-4 sm:flex-row sm:flex-wrap sm:items-end">
            <div className="flex items-center gap-2">
              <Label htmlFor="dateFrom" className="shrink-0 text-sm font-medium">{adminText("From")}</Label>
              <Input
                id="dateFrom"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                className="w-full sm:w-[160px]"
                max={dateTo || undefined}
              />
            </div>
            <div className="flex items-center gap-2">
              <Label htmlFor="dateTo" className="shrink-0 text-sm font-medium">{adminText("To")}</Label>
              <Input
                id="dateTo"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                className="w-full sm:w-[160px]"
                min={dateFrom || undefined}
              />
            </div>
            <div className="flex flex-col gap-3 sm:ms-auto sm:flex-row sm:items-center">
              <Button type="submit" className="w-full sm:w-auto"><Filter className="me-2 h-4 w-4" />{" " + adminText("Apply Filters")}</Button>
              <Button type="button" variant="outline" className="w-full sm:w-auto" onClick={() => {
                setSearchQuery('')
                setStatusFilter('all')
                setSourceFilter('all')
                setPaymentStatusFilter('all')
                setDateFrom('')
                setDateTo('')
                setVisitReviewFilter('all')
                onFilterChange({ page: 1 })
              }}>{adminText("Clear")}</Button>
            </div>
          </div>
        </form>

        {/* Table */}
        <div className="rounded-md border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-[120px]">{adminText("Booking ID")}</TableHead>
                <TableHead>{adminText("Status")}</TableHead>
                <TableHead>{adminText("Source")}</TableHead>
                <TableHead>{adminText("Patient")}</TableHead>
                <TableHead>{adminText("Provider")}</TableHead>
                <TableHead>{adminText("Service")}</TableHead>
                <TableHead className="w-[160px]">{adminText("Scheduled")}</TableHead>
                <TableHead className="w-[100px]">{adminText("Duration")}</TableHead>
                <TableHead className="w-[120px]">{adminText("Price")}</TableHead>
                <TableHead>{adminText("Payment")}</TableHead>
                <TableHead className="text-right w-[100px]">{adminText("Actions")}</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={11} className="text-center py-8">{adminText("Loading...")}</TableCell>
                </TableRow>
              ) : filteredBookings.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={11} className="text-center py-8 text-muted-foreground">{adminText("No bookings found")}</TableCell>
                </TableRow>
              ) : (
                filteredBookings.map(booking => (
                  <TableRow
                    key={booking.id}
                    onClick={() => onRowClick?.(booking)}
                    className="cursor-pointer hover:bg-muted/50"
                  >
                    <TableCell className="font-mono text-sm">
                      {booking.id.slice(0, 8)}...
                    </TableCell>
                    <TableCell>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <BookingStatusBadge status={booking.status} />
                        {booking.visitDurationReviewRequired && !booking.visitReviewedAt && (
                          <Badge variant="outline" className="border-amber-500/40 bg-amber-500/10 text-amber-800 dark:text-amber-200">
                            {t('Needs review', 'محتاجة مراجعة')}
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{adminText(getBookingSourceLabel(booking.source))}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 text-muted-foreground" />
                        <span>{booking.patient?.fullName || '—'}</span>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[220px]">
                      <div className="flex items-center gap-2">
                        <User className="h-4 w-4 shrink-0 text-muted-foreground" />
                        <Tooltip>
                          <TooltipTrigger asChild>
                            <span className="block min-w-0 flex-1 truncate">{booking.provider?.fullName || '—'}</span>
                          </TooltipTrigger>
                          <TooltipContent>{booking.provider?.fullName || '—'}</TooltipContent>
                        </Tooltip>
                      </div>
                    </TableCell>
                    <TableCell className="max-w-[220px]">
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <span className="block truncate">
                            {(locale === "ar" ? booking.catalog?.nameAr || booking.catalog?.nameEn : booking.catalog?.nameEn || booking.catalog?.nameAr) || booking.catalog?.code || '—'}
                          </span>
                        </TooltipTrigger>
                        <TooltipContent>
                          {[(locale === "ar" ? booking.catalog?.nameAr || booking.catalog?.nameEn : booking.catalog?.nameEn || booking.catalog?.nameAr), booking.catalog?.code].filter(Boolean).join(' • ') || '—'}
                        </TooltipContent>
                      </Tooltip>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5 text-muted-foreground" />
                        {formatDate(booking.scheduledAt, { hour: '2-digit', minute: '2-digit' })}
                      </div>
                    </TableCell>
                    <TableCell className="whitespace-nowrap">
                      <div className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                        {booking.durationMinutes}{" " + adminText("min")}</div>
                    </TableCell>
                    <TableCell className="font-mono tabular-nums">{booking.price.toLocaleString()}{" " + adminText("EGP")}</TableCell>
                    <TableCell>
                      <PaymentStatusBadge status={booking.paymentStatus} />
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button variant="ghost" className="h-8 w-8 p-0" aria-label={adminText("More actions")}>
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuLabel>{adminText("Booking Details")}</DropdownMenuLabel>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onClick={() => onRowClick?.(booking)}>
                            <Eye className="mr-2 h-4 w-4" />{adminText("View Details")}</DropdownMenuItem>
                          {booking.commissionEntry && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-primary">
                                <CreditCard className="mr-2 h-4 w-4" />{adminText("Commission:") + " "}{formatPiastres(booking.commissionEntry.amount)}
                              </DropdownMenuItem>
                            </>
                          )}
                          {(booking as BookingDetail).cancelReason && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-destructive">
                                <AlertCircle className="mr-2 h-4 w-4" />{adminText("Cancelled by") + " "}{adminText(getCancelledByLabel((booking as BookingDetail).cancelledBy))}: {(booking as BookingDetail).cancelReason}
                              </DropdownMenuItem>
                            </>
                          )}
                          {(booking as BookingDetail).rejectionReason && (
                            <>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-destructive">
                                <AlertCircle className="mr-2 h-4 w-4" />{adminText("Rejected:") + " "}{(booking as BookingDetail).rejectionReason}
                              </DropdownMenuItem>
                            </>
                          )}
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between mt-4">
            <span className="text-sm text-muted-foreground">{adminText("Page") + " "}{currentPage}{" " + adminText("of") + " "}{totalPages} — {total} {adminText("bookings")}
            </span>
            <Pagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={onPageChange}
              showFirstLast={false}
              showPrevNext={true}
              ariaLabel="Bookings pagination"
            />
          </div>
        )}
      </CardContent>
    </Card>
  )
}

function BookingStatusBadge({ status }: { status: BookingStatus }) {
  const {text: adminText}=useAdminTextLocale()
  const Icon = bookingStatusIcons[status] || Clock
  const label = getBookingStatusLabel(status)

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge className={cn('gap-1', getBookingStatusBadgeClass(status))}>
          <Icon className="h-3 w-3" />
          {adminText(label)}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{adminText(label)}</TooltipContent>
    </Tooltip>
  )
}

function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  const {text: adminText}=useAdminTextLocale()
  const Icon = paymentStatusIcons[status]
  const label = getPaymentStatusLabel(status)

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge className={cn('gap-1', getPaymentStatusBadgeClass(status))}>
          <Icon className="h-3 w-3" />
          {adminText(label)}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{adminText(label)}</TooltipContent>
    </Tooltip>
  )
}
