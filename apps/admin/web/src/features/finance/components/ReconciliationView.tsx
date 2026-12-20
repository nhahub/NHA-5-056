
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/components/ReconciliationView.tsx
 * ------------------------------------------------------------------
 * Renders balance reconciliation status and mismatch diagnostics from
 * GET /balance/reconciliation.
 */

import { CheckCircle2, AlertTriangle, RefreshCw, ShieldAlert } from 'lucide-react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatPiastres } from '@/lib/format'
import { queryErrorMessage } from '@/lib/queryError'
import { cn } from '@/lib/utils'
import { useReconciliation } from '../hooks/useFinance'

interface ReconciliationViewProps {
  className?: string
}

export function ReconciliationView({ className }: ReconciliationViewProps) {
  const { text: adminText } = useAdminTextLocale()

  const { reconciliation, isLoading, isFetching, isError, error, canView, refetch } =
    useReconciliation()

  if (!canView) {
    return (
      <Alert variant="destructive" className={className}>
        <ShieldAlert className="h-4 w-4" />
        <AlertDescription>{adminText("Balance reconciliation is restricted to owners and super-admins with balance permission.")}</AlertDescription>
      </Alert>
    )
  }

  if (isLoading) {
    return (
      <Card className={className}>
        <CardContent className="py-12 text-center text-muted-foreground">{adminText("Running ledger reconciliation check across all provider wallets...")}</CardContent>
      </Card>
    )
  }

  if (isError) {
    return (
      <Alert variant="destructive" className={className}>
        <AlertTriangle className="h-4 w-4" />
        <AlertDescription className="flex items-center justify-between gap-4">
          <span>{queryErrorMessage(error, 'Failed to load reconciliation report')}</span>
          <Button variant="outline" size="sm" onClick={() => refetch()}>{adminText("Retry")}</Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (!reconciliation) {
    return (
      <Alert className={className}>
        <AlertDescription>{adminText("No reconciliation data available.")}</AlertDescription>
      </Alert>
    )
  }

  const totalAbsDifference = reconciliation.mismatches.reduce(
    (sum, m) => sum + Math.abs(m.difference),
    0,
  )

  return (
    <div className={cn('space-y-6', className)}>
      {/* Status Banner */}
      {reconciliation.ok ? (
        <Alert className="border-green-500/40 bg-green-500/5 text-green-700 dark:text-green-400">
          <CheckCircle2 className="h-4 w-4" />
          <AlertDescription className="text-sm font-medium">{adminText("All") + " "}{reconciliation.checkedProviders}{" " + adminText("provider wallet(s) reconcile exactly with the immutable financial ledger (0 discrepancies found).")}</AlertDescription>
        </Alert>
      ) : (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription className="text-sm font-medium">{adminText("Detected") + " "}{reconciliation.mismatchCount}{" " + adminText("provider balance mismatch(es) across")}{' '}
            {reconciliation.checkedProviders}{" " + adminText("checked providers. Review ledger entries before performing manual adjustments.")}</AlertDescription>
        </Alert>
      )}

      {/* Summary KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{adminText("Checked Providers")}</CardDescription>
            <CardTitle className="text-2xl tabular-nums">{reconciliation.checkedProviders}</CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{adminText("Integrity Status")}</CardDescription>
            <CardTitle className="pt-1">
              <Badge variant={reconciliation.ok ? 'success' : 'destructive'}>
                {reconciliation.ok ? adminText("Balanced") : adminText("Mismatch Found")}
              </Badge>
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{adminText("Mismatch Count")}</CardDescription>
            <CardTitle
              className={cn(
                'text-2xl tabular-nums',
                reconciliation.mismatchCount > 0 && 'text-destructive',
              )}
            >
              {reconciliation.mismatchCount}
            </CardTitle>
          </CardHeader>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardDescription>{adminText("Total Absolute Variance")}</CardDescription>
            <CardTitle
              className={cn(
                'text-2xl font-mono tabular-nums',
                totalAbsDifference > 0 ? 'text-destructive' : 'text-green-600 dark:text-green-400',
              )}
            >
              {formatPiastres(totalAbsDifference)}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      {/* Mismatches Table */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-4">
          <div>
            <CardTitle>{adminText("Reconciliation Details")}</CardTitle>
            <CardDescription>{adminText("Compares each provider's stored balance against the sum of their ledger entries")}</CardDescription>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
          >
            <RefreshCw className={cn('me-2 h-4 w-4', isFetching && 'animate-spin')} />{adminText("Re-verify")}</Button>
        </CardHeader>
        <CardContent>
          {reconciliation.mismatches.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground border rounded-md">{adminText("No discrepancies detected across any checked provider wallets.")}</div>
          ) : (
            <div className="rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{adminText("Provider")}</TableHead>
                    <TableHead>{adminText("Provider ID")}</TableHead>
                    <TableHead className="text-end">{adminText("Stored Balance")}</TableHead>
                    <TableHead className="text-end">{adminText("Ledger Sum")}</TableHead>
                    <TableHead className="text-end">{adminText("Difference")}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {reconciliation.mismatches.map((item) => (
                    <TableRow key={item.providerId}>
                      <TableCell className="font-medium">
                        {item.fullName ?? adminText("Unnamed Provider")}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-muted-foreground">
                        {item.providerId}
                      </TableCell>
                      <TableCell className="text-end font-mono tabular-nums">
                        {item.balance !== null ? (
                          formatPiastres(item.balance)
                        ) : (
                          <Badge variant="outline">{adminText("Missing")}</Badge>
                        )}
                      </TableCell>
                      <TableCell className="text-end font-mono tabular-nums">
                        {formatPiastres(item.ledgerSum)}
                      </TableCell>
                      <TableCell className="text-end font-mono font-semibold tabular-nums text-destructive">
                        {item.difference >= 0 ? '+' : ''}
                        {formatPiastres(item.difference)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
