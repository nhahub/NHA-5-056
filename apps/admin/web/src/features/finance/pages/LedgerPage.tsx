
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/pages/LedgerPage.tsx
 * ------------------------------------------------------------------
 * Immutable financial ledger page with Cairo date range filtering and CSV export.
 */

import * as React from 'react'
import { useSearchParams } from 'react-router'
import { Download, RefreshCw, AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { PageHeader } from '@/components/layout/PageHeader'
import { useAccess } from '@/hooks/useAccess'
import { downloadCsv } from '@/lib/csv'
import { addDaysYmd, formatDateTime, isObjectIdString, toCairoDayIso } from '@/lib/format'
import { toast } from 'sonner'
import { LedgerTable } from '../components/LedgerTable'
import { useLedger } from '../hooks/useFinance'
import type { LedgerType } from '../types'

export function LedgerPage() {
  const { text: adminText } = useAdminTextLocale()

  const { hasPermission } = useAccess()
  const canView = hasPermission('balance')
  const [searchParams, setSearchParams] = useSearchParams()

  const rawProviderId = searchParams.get('providerId') ?? ''
  const validProviderId = isObjectIdString(rawProviderId) ? rawProviderId : undefined

  const [typeFilter, setTypeFilter] = React.useState<LedgerType | 'all'>('all')
  const [fromDate, setFromDate] = React.useState('')
  const [toDate, setToDate] = React.useState('')
  const [page, setPage] = React.useState(1)
  const limit = 25

  // Ensure from < to even when fromDate === toDate (toDate is treated as inclusive Cairo day)
  const { apiFrom, apiTo, invalidRange } = React.useMemo(() => {
    if (fromDate && toDate && fromDate > toDate) {
      return { apiFrom: undefined, apiTo: undefined, invalidRange: true }
    }
    return {
      apiFrom: fromDate ? toCairoDayIso(fromDate) : undefined,
      apiTo: toDate ? toCairoDayIso(addDaysYmd(toDate, 1)) : undefined,
      invalidRange: false,
    }
  }, [fromDate, toDate])

  const { entries, total, page: currentPage, isLoading, isFetching, refetch } = useLedger({
    page,
    limit,
    providerId: validProviderId,
    type: typeFilter === 'all' ? undefined : typeFilter,
    from: apiFrom,
    to: apiTo,
  })

  const handleClearFilters = () => {
    setTypeFilter('all')
    setFromDate('')
    setToDate('')
    setPage(1)
    if (searchParams.has('providerId')) {
      const next = new URLSearchParams(searchParams)
      next.delete('providerId')
      setSearchParams(next)
    }
  }

  const handleSelectProvider = (providerId: string) => {
    setPage(1)
    const next = new URLSearchParams(searchParams)
    next.set('providerId', providerId)
    setSearchParams(next)
  }

  const handleExportCsv = () => {
    if (entries.length === 0) {
      toast.info(adminText("No ledger entries on this page to export"))
      return
    }
    const headers = [
      'Entry ID',
      'Date (Cairo)',
      'Provider ID',
      'Provider Name',
      'Type',
      'Amount (EGP)',
      'Balance After (EGP)',
      'Reference',
      'Reason',
      'Actor',
    ]
    const rows = entries.map((e) => [
      e.id,
      formatDateTime(e.createdAt),
      e.provider.id,
      e.provider.fullName ?? 'Unnamed Provider',
      e.type,
      (e.amount / 100).toFixed(2),
      (e.balanceAfter / 100).toFixed(2),
      e.reference ?? '',
      e.reason ?? '',
      e.createdBy ? `${e.createdBy.name} (${e.createdBy.role})` : '',
    ])
    downloadCsv(`financial-ledger-page-${currentPage}.csv`, headers, rows)
    toast.success(adminText("Exported {p0} ledger entries", {p0: String(rows.length)}))
  }

  if (!canView) {
    return (
      <div className="py-12 text-center">
        <AlertTriangle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">{adminText("Access Denied")}</h2>
        <p className="text-muted-foreground">{adminText("You don't have permission to view the financial ledger.")}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader
          title={adminText("Financial Ledger")}
          description={adminText("Append-only transaction log across all provider wallets")}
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
        </div>
      </div>

      {invalidRange && (
        <div className="rounded-md border border-destructive/50 bg-destructive/10 px-4 py-2 text-sm text-destructive">{adminText("Invalid date range: &ldquo;From&rdquo; date must be earlier than or equal to &ldquo;To&rdquo; date.")}</div>
      )}

      <LedgerTable
        entries={entries}
        total={total}
        page={currentPage}
        limit={limit}
        typeFilter={typeFilter}
        fromDate={fromDate}
        toDate={toDate}
        providerId={validProviderId}
        isLoading={isLoading}
        onTypeFilterChange={(t) => {
          setTypeFilter(t)
          setPage(1)
        }}
        onFromDateChange={(d) => {
          setFromDate(d)
          setPage(1)
        }}
        onToDateChange={(d) => {
          setToDate(d)
          setPage(1)
        }}
        onClearFilters={handleClearFilters}
        onPageChange={setPage}
        onSelectProvider={handleSelectProvider}
      />
    </div>
  )
}
