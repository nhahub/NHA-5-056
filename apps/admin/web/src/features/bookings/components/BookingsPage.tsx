/**
 * src/features/bookings/components/BookingsPage.tsx
 * ------------------------------------------------------------------
 * Bookings Monitor page - read-only view of all bookings.
 * Uses BookingsTable and BookingDetailDialog for detail view.
 */

'use client'
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'


import { useState } from 'react'
import { useSearchParams } from 'react-router'
import type { BookingStatus } from '../types'
import { BookingsTable } from './BookingsTable'
import { BookingDetailDialog } from './BookingDetail'
import { useBookingsList, useBookingDetail } from '../hooks/useBookings'
import { PageHeader } from '@/components/layout/PageHeader'

export function BookingsPage() {
  const [params]=useSearchParams()
  return <BookingsPageContent key={params.toString()} />
}
function BookingsPageContent() {
  const [params]=useSearchParams()
  const status=params.get("status")
  const initialStatus = status && ["pending_provider","pending_payment","confirmed","upcoming","provider_on_the_way","arrived","in_progress","completed","rated","provider_rejected","cancelled"].includes(status) ? status as BookingStatus : "all"
  const stale = params.get("stale") === "true" ? "true" as const : undefined
  const visitReviewParam = params.get("visitReview")
  const visitReview = visitReviewParam === "pending" || visitReviewParam === "reviewed" ? visitReviewParam : undefined
  const { text: adminText } = useAdminTextLocale()

  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null)

  const {
    bookings,
    total,
    currentPage,
    isLoading,
    filters,
    setFilters,
    setPage,
  } = useBookingsList({status: initialStatus, stale, visitReview})

  const { booking: selectedBooking } = useBookingDetail(selectedBookingId)

  const handleRowClick = (booking: { id: string }) => {
    setSelectedBookingId(booking.id)
  }

  const handleCloseDetail = () => {
    setSelectedBookingId(null)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={adminText("Bookings Monitor")}
        description={adminText("Read-only view of all bookings across the platform. No admin actions available.")}
      />

      <BookingsTable
        bookings={bookings}
        currentPage={currentPage}
        total={total}
        onPageChange={setPage}
        onFilterChange={setFilters}
        initialFilters={filters}
        isLoading={isLoading}
        onRowClick={handleRowClick}
      />

      <BookingDetailDialog
        booking={selectedBooking}
        onClose={handleCloseDetail}
      />
    </div>
  )
}