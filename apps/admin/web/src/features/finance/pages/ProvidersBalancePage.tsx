
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/pages/ProvidersBalancePage.tsx
 * ------------------------------------------------------------------
 * Provider balances management page: filter, search, inspect ledger history,
 * adjust balance, record direct top-up, and export CSV.
 */

import * as React from 'react'
import { Link } from 'react-router'
import { Download, Plus, RefreshCw, AlertTriangle, Loader2, User, Wallet, Clock } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { PageHeader } from '@/components/layout/PageHeader'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'
import { useAccess } from '@/hooks/useAccess'
import { downloadCsv } from '@/lib/csv'
import { formatDateTime, formatEnumLabel, formatPiastres } from '@/lib/format'
import { queryErrorMessage } from '@/lib/queryError'
import { ROUTES } from '@/routes/paths'
import { toast } from 'sonner'
import { ProviderBalanceTable } from '../components/ProviderBalanceTable'
import { AdjustBalanceDialog } from '../components/AdjustBalanceDialog'
import { RecordDirectTopupDialog } from '../components/RecordDirectTopupDialog'
import {
  useProviderDetail,
  useProvidersBalance,
  useRecordDirectTopup,
} from '../hooks/useFinance'
import type { ProvidersQueryParams } from '../types'

export function ProvidersBalancePage() {
  const { text: adminText } = useAdminTextLocale()

  const { role, hasPermission } = useAccess()
  const canView = hasPermission('balance')
  const isSeniorRole = role === 'owner' || role === 'super-admin'
  const canAdjust = isSeniorRole && canView
  const canRecordDirect = isSeniorRole && canView

  const [state, setState] = React.useState<ProvidersQueryParams['state']>('all')
  const [searchQuery, setSearchQuery] = React.useState('')
  const [page, setPage] = React.useState(1)
  const limit = 20

  const [selectedProviderId, setSelectedProviderId] = React.useState<string | null>(null)
  const [adjustTarget, setAdjustTarget] = React.useState<{
    id: string
    name: string
    balance: number
  } | null>(null)
  const [directTopupOpen, setDirectTopupOpen] = React.useState(false)
  const [directDefaultProvider, setDirectDefaultProvider] = React.useState<{
    id: string
    name: string
  } | null>(null)

  const { providers, total, page: currentPage, isLoading, isFetching, refetch } =
    useProvidersBalance({
      page,
      limit,
      state,
      q: searchQuery.trim() || undefined,
    })

  const {
    provider: detailData,
    isLoading: detailLoading,
    isError: detailError,
  } = useProviderDetail(selectedProviderId)

  const recordDirectMutation = useRecordDirectTopup()

  const handleStateChange = (nextState: ProvidersQueryParams['state']) => {
    setState(nextState ?? 'all')
    setPage(1)
  }

  const handleSearchChange = (nextSearch: string) => {
    setSearchQuery(nextSearch)
    setPage(1)
  }

  const handleOpenDirectTopup = (providerId?: string, providerName?: string) => {
    if (providerId && providerName) {
      setDirectDefaultProvider({ id: providerId, name: providerName })
    } else {
      setDirectDefaultProvider(null)
    }
    setDirectTopupOpen(true)
  }

  const handleRecordDirectSubmit = async (payload: {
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
      setDirectTopupOpen(false)
      setDirectDefaultProvider(null)
      return true
    } catch (err) {
      toast.error(queryErrorMessage(err, 'Failed to record direct top-up'))
      return false
    }
  }

  const handleExportCsv = () => {
    if (providers.length === 0) {
      toast.info(adminText("No provider balances on this page to export"))
      return
    }
    const headers = [
      'Provider ID',
      'Full Name',
      'Profession Code',
      'Profession (AR)',
      'Approved',
      'Balance (EGP)',
      'Balance (Piastres)',
    ]
    const rows = providers.map((item) => [
      item.provider.id,
      item.provider.fullName ?? 'Unnamed Provider',
      item.provider.profession?.code ?? '',
      item.provider.profession?.nameAr ?? '',
      item.provider.isApproved ? 'Yes' : 'No',
      (item.balance / 100).toFixed(2),
      item.balance,
    ])
    downloadCsv(`provider-balances-page-${currentPage}.csv`, headers, rows)
    toast.success(adminText("Exported {p0} provider balances", {p0: String(rows.length)}))
  }

  if (!canView) {
    return (
      <div className="py-12 text-center">
        <AlertTriangle className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
        <h2 className="text-xl font-semibold mb-2">{adminText("Access Denied")}</h2>
        <p className="text-muted-foreground">{adminText("You don't have permission to view provider balances.")}</p>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <PageHeader
          title={adminText("Provider Balances")}
          description={adminText("Monitor provider wallets, inspect recent ledger activity, and record balance changes")}
        />
        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              refetch()
            }}
            disabled={isFetching}
          >
            <RefreshCw className={`me-2 h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />{adminText("Refresh")}</Button>
          <Button variant="outline" size="sm" onClick={handleExportCsv}>
            <Download className="me-2 h-4 w-4" />{adminText("Export CSV")}</Button>
          {canRecordDirect && (
            <Button size="sm" onClick={() => handleOpenDirectTopup()}>
              <Plus className="me-2 h-4 w-4" />{adminText("Direct Top-up")}</Button>
          )}
        </div>
      </div>

      {/* Balances Table */}
      <ProviderBalanceTable
        providers={providers}
        total={total}
        page={currentPage}
        limit={limit}
        state={state}
        searchQuery={searchQuery}
        isLoading={isLoading}
        canAdjust={canAdjust}
        canRecordDirect={canRecordDirect}
        onStateChange={handleStateChange}
        onSearchChange={handleSearchChange}
        onPageChange={setPage}
        onAdjust={(id, name, balance) => setAdjustTarget({ id, name, balance })}
        onViewDetails={(id) => setSelectedProviderId(id)}
        onRecordDirectTopup={(id, name) => handleOpenDirectTopup(id, name)}
      />

      {/* Adjust Balance Dialog */}
      <AdjustBalanceDialog
        key={adjustTarget?.id ?? 'closed'}
        open={Boolean(adjustTarget)}
        onOpenChange={(open) => {
          if (!open) setAdjustTarget(null)
        }}
        provider={adjustTarget}
      />

      {/* Direct Top-up Dialog */}
      <RecordDirectTopupDialog
        key={
          directDefaultProvider?.id ?? (directTopupOpen ? 'direct-topup-open' : 'direct-topup-closed')
        }
        open={directTopupOpen}
        onOpenChange={(open) => {
          setDirectTopupOpen(open)
          if (!open) setDirectDefaultProvider(null)
        }}
        defaultProvider={directDefaultProvider}
        isPending={recordDirectMutation.isLoading}
        onSubmit={handleRecordDirectSubmit}
      />

      {/* Provider Balance Details Dialog */}
      <Dialog
        open={Boolean(selectedProviderId)}
        onOpenChange={(open) => {
          if (!open) setSelectedProviderId(null)
        }}
      >
        {/* `cn` has no tailwind-merge, so the base DialogContent `md:max-w-sm`
            would win over any `max-w-*` className; the width is set here instead. */}
        <DialogContent
          className="grid-rows-[auto_minmax(0,1fr)_auto] max-h-[85vh]"
          style={{ maxWidth: 'min(48rem, calc(100vw - 2rem))' }}
        >
          <DialogHeader className="pe-10">
            <DialogTitle>{adminText("Provider Wallet Details")}</DialogTitle>
            <DialogDescription>{adminText("Current balance, pending top-up count, and last 10 ledger entries")}</DialogDescription>
          </DialogHeader>

          {detailLoading ? (
            <div className="flex min-h-0 items-center justify-center gap-2 py-10 text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />{adminText("Loading provider wallet...")}</div>
          ) : detailError || !detailData ? (
            <div className="flex min-h-0 items-center justify-center py-10 text-sm text-destructive">{adminText("Failed to load provider balance details.")}</div>
          ) : (
            <>
              <div
                role="region"
                tabIndex={0}
                aria-label={adminText("Provider wallet details")}
                className="min-h-0 space-y-5 overflow-y-auto pe-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
              >
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border bg-muted/30 p-4">
                    <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <User className="h-3.5 w-3.5" />{adminText("Provider")}</div>
                    <div className="mt-1.5 font-semibold leading-tight">
                      {detailData.provider.fullName ?? adminText("Unnamed Provider")}
                    </div>
                    <div className="mt-1 text-xs text-muted-foreground">
                      {detailData.provider.profession?.nameAr ?? adminText("No profession")}
                    </div>
                  </div>

                  <div className="rounded-xl border bg-muted/30 p-4">
                    <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <Wallet className="h-3.5 w-3.5" />{adminText("Current Balance")}</div>
                    <div
                      className={cn(
                        'mt-1.5 font-mono text-xl font-bold leading-tight tabular-nums',
                        detailData.balance <= 0
                          ? 'text-red-600 dark:text-red-400'
                          : 'text-green-600 dark:text-green-400',
                      )}
                    >
                      {formatPiastres(detailData.balance)}
                    </div>
                  </div>

                  <div className="rounded-xl border bg-muted/30 p-4">
                    <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />{adminText("Pending Bank Top-ups")}</div>
                    <div className="mt-1.5 flex items-center gap-2">
                      <span className="text-xl font-bold leading-tight tabular-nums">
                        {detailData.pendingTopups}
                      </span>
                      <Badge variant={detailData.provider.isApproved ? 'success' : 'secondary'}>
                        {detailData.provider.isApproved ? adminText("Approved") : adminText("Not Approved")}
                      </Badge>
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold">{adminText("Recent Ledger Entries")}</h3>
                    <span className="text-xs text-muted-foreground">
                      {detailData.lastEntries.length === 0
                        ? adminText("No entries yet")
                        : adminText("Showing last {p0}", {p0: String(detailData.lastEntries.length)})}
                    </span>
                  </div>

                  {detailData.lastEntries.length === 0 ? (
                    <div className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">{adminText("No ledger entries recorded yet for this provider.")}</div>
                  ) : (
                    <div className="divide-y overflow-hidden rounded-lg border">
                      {detailData.lastEntries.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex flex-col gap-2 p-3.5 text-sm transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <Badge variant="outline">{adminText(formatEnumLabel(entry.type))}</Badge>
                              <span className="text-xs text-muted-foreground">
                                {formatDateTime(entry.createdAt)}
                              </span>
                            </div>
                            {(entry.reason || entry.reference) && (
                              <div className="text-xs text-muted-foreground">
                                {entry.reason ? entry.reason : ''}
                                {entry.reason && entry.reference ? ' • ' : ''}
                                {entry.reference ? adminText("Ref: {p0}", {p0: String(entry.reference)}) : ''}
                              </div>
                            )}
                          </div>
                          <div className="shrink-0 text-end">
                            <div
                              className={cn(
                                'font-mono font-semibold tabular-nums',
                                entry.amount >= 0
                                  ? 'text-green-600 dark:text-green-400'
                                  : 'text-red-600 dark:text-red-400',
                              )}
                            >
                              {entry.amount >= 0 ? '+' : ''}
                              {formatPiastres(entry.amount)}
                            </div>
                            <div className="font-mono text-xs text-muted-foreground tabular-nums">{adminText("After:") + " "}{formatPiastres(entry.balanceAfter)}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" size="sm" asChild>
                  <Link
                    to={`${ROUTES.finance.ledger}?providerId=${encodeURIComponent(detailData.provider.id)}`}
                  >{adminText("View Full Ledger")}</Link>
                </Button>
                {canAdjust && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const target = {
                        id: detailData.provider.id,
                        name: detailData.provider.fullName ?? 'Unnamed Provider',
                        balance: detailData.balance,
                      }
                      setSelectedProviderId(null)
                      setAdjustTarget(target)
                    }}
                  >{adminText("Adjust Balance")}</Button>
                )}
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
