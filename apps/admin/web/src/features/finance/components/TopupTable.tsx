
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/components/TopupTable.tsx
 * ------------------------------------------------------------------
 * Bank top-ups table displaying `transferReference`, status tabs triggering
 * backend filtering (`all | pending | recorded | rejected`), and pending actions.
 */

import { CheckCircle, ChevronLeft, ChevronRight, XCircle } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDateTime, formatEnumLabel, formatPiastres } from '@/lib/format'
import type { BankTopup, TopupStatus } from '../types'

interface TopupTableProps {
  topups: BankTopup[]
  total: number
  page: number
  limit: number
  statusFilter: TopupStatus | 'all'
  isLoading: boolean
  canManageTopups: boolean
  onStatusChange: (status: TopupStatus | 'all') => void
  onPageChange: (page: number) => void
  onRecord: (topup: BankTopup) => void
  onReject: (topup: BankTopup) => void
}

function statusVariant(status: TopupStatus) {
  switch (status) {
    case 'pending':
      return 'warning' as const
    case 'recorded':
      return 'success' as const
    case 'rejected':
      return 'destructive' as const
  }
}

export function TopupTable({
  topups,
  total,
  page,
  limit,
  statusFilter,
  isLoading,
  canManageTopups,
  onStatusChange,
  onPageChange,
  onRecord,
  onReject,
}: TopupTableProps) {
  const { text: adminText } = useAdminTextLocale()

  const totalPages = Math.max(1, Math.ceil(total / limit))

  return (
    <div className="space-y-4">
      <Tabs
        value={statusFilter}
        onValueChange={(value) => onStatusChange(value as TopupStatus | 'all')}
      >
        <TabsList className="inline-flex">
          <TabsTrigger value="all">{adminText("All")}</TabsTrigger>
          <TabsTrigger value="pending">{adminText("Pending")}</TabsTrigger>
          <TabsTrigger value="recorded">{adminText("Recorded")}</TabsTrigger>
          <TabsTrigger value="rejected">{adminText("Rejected")}</TabsTrigger>
        </TabsList>
      </Tabs>

      <div className="rounded-md border bg-card">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>{adminText("Submitted")}</TableHead>
              <TableHead>{adminText("Provider")}</TableHead>
              <TableHead>{adminText("Transfer Reference")}</TableHead>
              <TableHead className="text-end">{adminText("Amount")}</TableHead>
              <TableHead>{adminText("Status")}</TableHead>
              <TableHead>{adminText("Resolution")}</TableHead>
              {canManageTopups && <TableHead className="text-end">{adminText("Actions")}</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {isLoading ? (
              <TableRow>
                <TableCell
                  colSpan={canManageTopups ? 7 : 6}
                  className="text-center py-8 text-muted-foreground"
                >{adminText("Loading bank top-ups...")}</TableCell>
              </TableRow>
            ) : topups.length === 0 ? (
              <TableRow>
                <TableCell
                  colSpan={canManageTopups ? 7 : 6}
                  className="text-center py-8 text-muted-foreground"
                >{adminText("No bank top-ups found for this filter.")}</TableCell>
              </TableRow>
            ) : (
              topups.map((topup) => (
                <TableRow key={topup.id}>
                  <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                    {formatDateTime(topup.createdAt)}
                  </TableCell>
                  <TableCell>
                    <div className="font-medium">
                      {topup.provider?.fullName ?? adminText("Unknown Provider")}
                    </div>
                    {topup.provider && (
                      <div className="text-xs text-muted-foreground font-mono tabular-nums">{adminText("Wallet:") + " "}{formatPiastres(topup.provider.balance)}
                      </div>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {topup.transferReference}
                  </TableCell>
                  <TableCell className="text-end font-mono font-semibold tabular-nums whitespace-nowrap">
                    {formatPiastres(topup.amount)}
                  </TableCell>
                  <TableCell>
                    <Badge variant={statusVariant(topup.status)}>
                      {adminText(formatEnumLabel(topup.status))}
                    </Badge>
                  </TableCell>
                  <TableCell className="max-w-[240px] text-xs text-muted-foreground">
                    {topup.status === 'recorded' && (
                      <div>
                        <div>{topup.recordedAt ? formatDateTime(topup.recordedAt) : adminText("Recorded")}</div>
                        {topup.recordedBy && <div>{adminText("by") + " "}{topup.recordedBy.name}</div>}
                      </div>
                    )}
                    {topup.status === 'rejected' && (
                      <div className="text-destructive truncate" title={topup.rejectionReason ?? undefined}>
                        {topup.rejectionReason ?? adminText("Rejected")}
                      </div>
                    )}
                    {topup.status === 'pending' && <span>{adminText("Awaiting review")}</span>}
                  </TableCell>
                  {canManageTopups && (
                    <TableCell className="text-end whitespace-nowrap">
                      {topup.status === 'pending' ? (
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => onRecord(topup)}
                          >
                            <CheckCircle className="me-1 h-3.5 w-3.5 text-green-600" />{adminText("Record")}</Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-destructive hover:text-destructive"
                            onClick={() => onReject(topup)}
                          >
                            <XCircle className="me-1 h-3.5 w-3.5" />{adminText("Reject")}</Button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
        <div className="text-muted-foreground">{adminText("Showing page") + " "}{page}{" " + adminText("of") + " "}{totalPages} ({total}{" " + adminText("total requests)")}</div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.max(1, page - 1))}
            disabled={page <= 1 || isLoading}
          >
            <ChevronLeft className="h-4 w-4 me-1" />{adminText("Previous")}</Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => onPageChange(Math.min(totalPages, page + 1))}
            disabled={page >= totalPages || isLoading}
          >{adminText("Next")}<ChevronRight className="h-4 w-4 ms-1" />
          </Button>
        </div>
      </div>
    </div>
  )
}
