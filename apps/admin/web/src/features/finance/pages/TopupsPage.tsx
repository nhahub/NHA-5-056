
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/pages/TopupsPage.tsx
 * ------------------------------------------------------------------
 * Bank top-ups management page: review pending transfers, record with
 * password reauth, reject with reason, or create a direct bank top-up.
 */

import * as React from 'react'
import { useSearchParams } from 'react-router'
import { AlertTriangle, Download, Plus, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAccess } from '@/hooks/useAccess'
import { downloadCsv } from '@/lib/csv'
import { formatDateTime, formatPiastres } from '@/lib/format'
import { queryErrorMessage } from '@/lib/queryError'
import { toast } from 'sonner'
import { TopupTable } from '../components/TopupTable'
import { RecordTopupDialog } from '../components/RecordTopupDialog'
import { RecordDirectTopupDialog } from '../components/RecordDirectTopupDialog'
import { RejectTopupDialog } from '../components/RejectTopupDialog'
import {
  useRecordDirectTopup,
  useRejectTopup,
  useTopups,
} from '../hooks/useFinance'
import type { BankTopup, TopupStatus } from '../types'

export function TopupsPage() {
  const [params]=useSearchParams()
  return <TopupsPageContent key={params.toString()} />
}
function TopupsPageContent() {
  const [params]=useSearchParams()
  const { text: adminText } = useAdminTextLocale()

  const { role, hasPermission } = useAccess()
  const canView = hasPermission('balance')
  const canRecordDirect = (role === 'owner' || role === 'super-admin') && canView

  const [statusFilter, setStatusFilter] = React.useState<TopupStatus | 'all'>(params.get('status') === 'pending' ? 'pending' : 'all')
  const [page, setPage] = React.useState(1)
  const limit = 20

  const [recordTarget, setRecordTarget] = React.useState<{
    id: string
    providerName: string
    amount: number
    transferReference?: string
  } | null>(null)
  const [rejectTarget, setRejectTarget] = React.useState<{
    id: string
    providerName: string
  } | null>(null)
  const [directOpen, setDirectOpen] = React.useState(false)

  const { topups, total, page: currentPage, isLoading, isFetching, refetch } = useTopups({
    page,
    limit,
    status: statusFilter,
  })

  const recordDirectMutation = useRecordDirectTopup()
  const rejectMutation = useRejectTopup()

  const handleStatusChange = (nextStatus: TopupStatus | 'all') => {
    setStatusFilter(nextStatus)
    setPage(1)
  }

  const handleOpenRecord = (topup: BankTopup) => {
    setRecordTarget({
      id: topup.id,
      providerName: topup.provider?.fullName ?? 'Unknown Provider',
      amount: topup.amount,
      transferReference: topup.transferReference,
    })
  }

  const handleOpenReject = (topup: BankTopup) => {
    setRejectTarget({
      id: topup.id,
      providerName: topup.provider?.fullName ?? 'Unknown Provider',
    })
  }

  const handleRejectSubmit = async ({
    id,
    reason,
  }: {
    id: string
    reason: string
  }): Promise<boolean> => {
    try {
      await rejectMutation
        .trigger({ id, data: { rejectionReason: reason } })
        .unwrap()
      toast.success(adminText("Bank top-up rejected"))
      setRejectTarget(null)
      return true
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Failed to reject bank top-up'))
      return false
    }
  }

  const handleDirectSubmit = async (payload: {
    providerId: string
    amount: number
    transferReference: string
    currentPassword: string
  }): Promise<boolean> => {
    try {
      const res = await recordDirectMutation.trigger(payload).unwrap()
      toast.success(
        adminText("Direct top-up recorded. New balance: {p0}", {p0: String(formatPiastres(res.balanceAfter))}),
      )
      setDirectOpen(false)
      return true
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Failed to record direct top-up'))
      return false
    }
  }

  const handleExportCsv = () => {
    if (topups.length === 0) {
      toast.info(adminText("No top-ups on this page to export"))
      return
    }
    const headers = [
      'Top-up ID',
      'Submitted',
      'Provider',
      'Transfer Reference',
      'Amount (EGP)',
      'Status',
      'Recorded At',
      'Rejection Reason',
    ]
    const rows = topups.map((t) => [
      t.id,
      formatDateTime(t.createdAt),
      t.provider?.fullName ?? 'Unknown Provider',
      t.transferReference,
      (t.amount / 100).toFixed(2),
      t.status,
      t.recordedAt ? formatDateTime(t.recordedAt) : '',
      t.rejectionReason ?? '',
    ])
    downloadCsv(`bank-topups-${statusFilter}-page-${currentPage}.csv`, headers, rows)
    toast.success(adminText("Exported {p0} bank top-ups", {p0: String(rows.length)}))
  }

  if (!canView) {
    return (
      <div className="py-12 text-center">
        <AlertTriangle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">{adminText("Access Denied")}</h2>
        <p className="text-muted-foreground">{adminText("You don't have permission to manage bank top-ups.")}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader
          title={adminText("Bank Top-ups")}
          description={adminText("Verify transfer references and credit provider balances")}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={`me-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />{adminText("Refresh")}</Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="me-2 h-4 w-4" />{adminText("Export CSV")}</Button>
          {canRecordDirect && (
            <Button size="sm" onClick={() => setDirectOpen(true)}>
              <Plus className="me-2 h-4 w-4" />{adminText("Direct Top-up")}</Button>
          )}
        </div>
      </div>

      <TopupTable
        topups={topups}
        total={total}
        page={currentPage}
        limit={limit}
        statusFilter={statusFilter}
        isLoading={isLoading}
        canManageTopups={canView}
        onStatusChange={handleStatusChange}
        onPageChange={setPage}
        onRecord={handleOpenRecord}
        onReject={handleOpenReject}
      />

      {/* Record Pending Top-up (handles mutation + currentPassword internally) */}
      <RecordTopupDialog
        open={Boolean(recordTarget)}
        onOpenChange={(open) => {
          if (!open) setRecordTarget(null)
        }}
        topup={recordTarget}
        onSuccess={() => setRecordTarget(null)}
      />

      {/* Direct Top-up */}
      <RecordDirectTopupDialog
        key={directOpen ? 'direct-open' : 'direct-closed'}
        open={directOpen}
        onOpenChange={setDirectOpen}
        isPending={recordDirectMutation.isLoading}
        onSubmit={handleDirectSubmit}
      />

      {/* Reject Top-up */}
      <RejectTopupDialog
        open={Boolean(rejectTarget)}
        onOpenChange={(open) => {
          if (!open) setRejectTarget(null)
        }}
        topup={rejectTarget}
        isPending={rejectMutation.isLoading}
        onSubmit={handleRejectSubmit}
      />
    </div>
  )
}
