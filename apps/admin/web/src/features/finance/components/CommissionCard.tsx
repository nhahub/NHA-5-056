
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/components/CommissionCard.tsx
 * ------------------------------------------------------------------
 * Component for displaying and updating platform commission rate (0% to 100%).
 * Sends `rate` (fraction 0..1, max 4 decimals) + `currentPassword` (reauth).
 */

import * as React from 'react'
import { Percent, Edit, Save, X, Loader2, AlertTriangle, Lock } from 'lucide-react'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Separator } from '@/components/ui/separator'
import { formatEgp } from '@/lib/format'
import { queryErrorMessage } from '@/lib/queryError'
import { useUpdateCommission } from '../hooks/useFinance'
import { toast } from 'sonner'
import type { CommissionRate } from '../types'

interface CommissionCardProps {
  commission: CommissionRate | null
  canUpdate: boolean
  isLoading?: boolean
}

const MAX_COMMISSION_PERCENT = 100

export function CommissionCard({ commission, canUpdate, isLoading }: CommissionCardProps) {
  const { text: adminText } = useAdminTextLocale()

  const [isEditing, setIsEditing] = React.useState(false)
  const [editValue, setEditValue] = React.useState('')
  const [currentPassword, setCurrentPassword] = React.useState('')
  const { trigger: updateCommission, isLoading: isPending } = useUpdateCommission()

  const handleStartEditing = () => {
    setEditValue(commission ? commission.percent.toString() : '')
    setCurrentPassword('')
    setIsEditing(true)
  }

  const handleCancel = () => {
    setIsEditing(false)
    setCurrentPassword('')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const percent = parseFloat(editValue)
    if (isNaN(percent) || percent < 0 || percent > MAX_COMMISSION_PERCENT) {
      toast.error(adminText("Commission must be between 0% and {p0}%", {p0: String(MAX_COMMISSION_PERCENT)}))
      return
    }

    if (!currentPassword.trim()) {
      toast.error(adminText("Please enter your current password to confirm"))
      return
    }

    // Fraction with at most 4 decimals as required by commissionValidator
    const rate = Number((percent / 100).toFixed(4))

    try {
      await updateCommission({ rate, currentPassword }).unwrap()
      toast.success(adminText("Commission rate updated successfully"))
      setIsEditing(false)
      setCurrentPassword('')
    } catch (error: unknown) {
      toast.error(queryErrorMessage(error))
    }
  }

  if (isLoading) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-muted-foreground" />{adminText("Commission Rate")}</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="h-12 w-24 animate-pulse bg-muted rounded" />
        </CardContent>
      </Card>
    )
  }

  if (!commission) {
    return (
      <Card className="w-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Percent className="h-5 w-5 text-muted-foreground" />{adminText("Commission Rate")}</CardTitle>
        </CardHeader>
        <CardContent>
          <Alert variant="outline" className="mb-4">
            <AlertTriangle className="h-4 w-4" />
            <AlertDescription>{adminText("Commission data not available")}</AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    )
  }

  const exampleCommission = (1000 * commission.percent) / 100
  const exampleProvider = 1000 - exampleCommission

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Percent className="h-5 w-5 text-muted-foreground" />{adminText("Platform Commission Rate")}</CardTitle>
        <CardDescription>{adminText("Percentage deducted from each completed booking as platform commission")}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {!isEditing && (
            <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-baseline gap-4">
                <span className="text-4xl font-bold font-mono tabular-nums">
                  {commission.percent.toFixed(2)}%
                </span>
                <Badge variant="secondary" className="text-sm">
                  {commission.source === 'default'
                    ? adminText("Default Rate")
                    : commission.updatedAt
                      ? adminText("Updated {p0}", {p0: String(new Date(commission.updatedAt).toLocaleDateString())})
                      : adminText("Custom Setting")}
                </Badge>
              </div>
              {canUpdate && (
                <Button variant="outline" size="sm" onClick={handleStartEditing} className="gap-1">
                  <Edit className="h-3.5 w-3.5" />{adminText("Edit Rate")}</Button>
              )}
            </div>
          )}

          {isEditing && (
            <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border p-4 bg-muted/20">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="commission-percent">{adminText("Commission Percentage (0–")}{MAX_COMMISSION_PERCENT}%)</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="commission-percent"
                      type="number"
                      min="0"
                      max={MAX_COMMISSION_PERCENT}
                      step="0.01"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-[130px] text-right font-mono text-lg"
                      disabled={isPending}
                      autoFocus
                      required
                    />
                    <span className="text-xl font-bold text-muted-foreground">%</span>
                  </div>
                  <p className="text-xs text-muted-foreground">{adminText("Allowed range: 0% to") + " "}{MAX_COMMISSION_PERCENT}{adminText("% (up to 2 decimals).")}</p>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="commission-password" className="flex items-center gap-1.5">
                    <Lock className="h-3.5 w-3.5 text-muted-foreground" />{adminText("Current Password *")}</Label>
                  <Input
                    id="commission-password"
                    type="password"
                    placeholder={adminText("Enter your password")}
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    disabled={isPending}
                    required
                    autoComplete="current-password"
                  />
                </div>
              </div>

              <Alert variant="outline" className="mb-0">
                <AlertTriangle className="h-4 w-4" />
                <AlertDescription className="text-xs">{adminText("Changing the commission rate affects all bookings completed after this change.")}</AlertDescription>
              </Alert>

              <div className="flex gap-2">
                <Button type="submit" disabled={isPending} className="gap-1">
                  {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}{adminText("Save Rate")}</Button>
                <Button type="button" variant="outline" onClick={handleCancel} disabled={isPending} className="gap-1">
                  <X className="h-3.5 w-3.5" />{adminText("Cancel")}</Button>
              </div>
            </form>
          )}

          <Separator />
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
            <div className="space-y-1">
              <span className="text-muted-foreground block">{adminText("Current Rate")}</span>
              <span className="font-mono font-medium tabular-nums">{commission.percent.toFixed(2)}%</span>
            </div>
            <div className="space-y-1">
              <span className="text-muted-foreground block">{adminText("Last Updated")}</span>
              <span className="font-medium">
                {commission.updatedAt ? new Date(commission.updatedAt).toLocaleString() : adminText("Using default (10%)")}
              </span>
            </div>
            <div className="space-y-1">
              <span className="text-muted-foreground block">{adminText("Updated By")}</span>
              <span className="font-medium">{commission.updatedBy?.name || adminText("System")}</span>
            </div>
          </div>

          <div className="p-3 rounded-lg bg-muted/50 border">
            <p className="text-sm font-medium mb-2">{adminText("Example Calculation")}</p>
            <div className="space-y-1 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">{adminText("Booking Amount")}</span>
                <span className="font-mono tabular-nums">{formatEgp(1000)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">{adminText("Commission (")}{commission.percent.toFixed(2)}%)</span>
                <span className="font-mono tabular-nums text-red-600 dark:text-red-400">-{formatEgp(exampleCommission)}</span>
              </div>
              <div className="flex justify-between border-t pt-1">
                <span className="font-medium">{adminText("Provider Receives")}</span>
                <span className="font-bold font-mono tabular-nums text-green-600 dark:text-green-400">
                  {formatEgp(exampleProvider)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
