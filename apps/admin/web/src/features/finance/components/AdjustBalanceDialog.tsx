
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/components/AdjustBalanceDialog.tsx
 * ------------------------------------------------------------------
 * Dialog for adjusting a provider's balance (owner/super-admin only).
 * Converts EGP input -> integer piastres, generates idempotency requestId,
 * and sends `currentPassword` required by backend reauthentication middleware.
 */

import * as React from 'react'
import {
  Plus,
  Minus,
  Loader2,
  AlertTriangle,
  Lock,
  Wallet,
  Coins,
  ShieldCheck,
} from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { cn } from '@/lib/utils'
import { formatPiastres, generateRequestId } from '@/lib/format'
import { queryErrorMessage } from '@/lib/queryError'
import { useAdjustBalance } from '../hooks/useFinance'
import { toast } from 'sonner'

interface AdjustBalanceDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  provider: { id: string; name: string; balance: number } | null
}

const MAX_ADJUSTMENT_EGP = 10000

export function AdjustBalanceDialog({ open, onOpenChange, provider }: AdjustBalanceDialogProps) {
  if (!provider) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <AdjustBalanceDialogBody
          key={provider.id}
          provider={provider}
          onClose={() => onOpenChange(false)}
        />
      )}
    </Dialog>
  )
}

function AdjustBalanceDialogBody({
  provider,
  onClose,
}: {
  provider: { id: string; name: string; balance: number }
  onClose: () => void
}) {
  const { text: adminText } = useAdminTextLocale()

  const [type, setType] = React.useState<'credit' | 'debit'>('credit')
  const [amount, setAmount] = React.useState('')
  const [reason, setReason] = React.useState('')
  const [currentPassword, setCurrentPassword] = React.useState('')
  const [requestId] = React.useState(() => generateRequestId('adj'))
  const { trigger: adjustBalance, isLoading: isPending } = useAdjustBalance()

  const amountValue = parseFloat(amount)
  const isValidAmount = !isNaN(amountValue) && amountValue > 0 && amountValue <= MAX_ADJUSTMENT_EGP
  const deltaPiastres = isValidAmount
    ? (type === 'credit' ? Math.round(amountValue * 100) : -Math.round(amountValue * 100))
    : 0
  const newBalancePiastres = provider.balance + deltaPiastres

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!isValidAmount || deltaPiastres === 0) {
      toast.error(adminText("Please enter a valid amount between 0.01 and {p0} EGP", {p0: String(MAX_ADJUSTMENT_EGP.toLocaleString())}))
      return
    }

    const cleanReason = reason.trim()
    if (cleanReason.length < 5 || cleanReason.length > 300) {
      toast.error(adminText("Reason must be 5 to 300 characters"))
      return
    }

    if (!currentPassword.trim()) {
      toast.error(adminText("Please enter your current password to confirm"))
      return
    }

    try {
      await adjustBalance({
        providerId: provider.id,
        data: {
          amount: deltaPiastres,
          reason: cleanReason,
          requestId,
          currentPassword,
        },
      }).unwrap()

      toast.success(adminText("Balance {p0} successfully", {p0: String(type === 'credit' ? 'credited' : 'debited')}))
      onClose()
    } catch (error: unknown) {
      toast.error(queryErrorMessage(error))
    }
  }

  return (
    // `cn` has no tailwind-merge, so the base DialogContent `md:max-w-sm` would
    // win over any `max-w-*` className; the width is set here instead.
    <DialogContent
      className="grid-rows-[auto_minmax(0,1fr)] max-h-[90vh]"
      style={{ maxWidth: 'min(42rem, calc(100vw - 2rem))' }}
    >
      <DialogHeader className="pe-10">
        <DialogTitle>{adminText("Adjust Balance")}</DialogTitle>
        <DialogDescription>{adminText("Adjust the balance for") + " "}<strong>{provider.name}</strong>
        </DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
        <div
          role="region"
          tabIndex={0}
          aria-label={adminText("Adjust balance form")}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto pe-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Section
            icon={<Wallet className="h-4 w-4" />}
            title={adminText("Adjustment")}
            description={adminText("Choose whether to add or subtract funds and review the current wallet balance.")}
          >
            <div className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-2.5 text-sm">
              <span className="text-muted-foreground">{adminText("Current Balance")}</span>
              <strong className="font-mono">{formatPiastres(provider.balance)}</strong>
            </div>

            <div className="space-y-2">
              <Label>{adminText("Adjustment Type")}</Label>
              <RadioGroup
                value={type}
                onValueChange={(value) => setType(value as 'credit' | 'debit')}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <Label
                  htmlFor="adj-credit"
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-medium text-green-600 transition-colors dark:text-green-400',
                    type === 'credit' && 'border-green-500/60 bg-green-500/10 ring-1 ring-green-500/40',
                  )}
                >
                  <RadioGroupItem id="adj-credit" value="credit" />
                  <Plus className="h-4 w-4" />{adminText("Credit (Add)")}</Label>
                <Label
                  htmlFor="adj-debit"
                  className={cn(
                    'flex cursor-pointer items-center gap-2 rounded-lg border p-3 text-sm font-medium text-red-600 transition-colors dark:text-red-400',
                    type === 'debit' && 'border-red-500/60 bg-red-500/10 ring-1 ring-red-500/40',
                  )}
                >
                  <RadioGroupItem id="adj-debit" value="debit" />
                  <Minus className="h-4 w-4" />{adminText("Debit (Subtract)")}</Label>
              </RadioGroup>
            </div>
          </Section>

          <Section
            icon={<Coins className="h-4 w-4" />}
            title={adminText("Amount")}
            description={adminText("Enter an amount up to {p0} EGP.", {p0: String(MAX_ADJUSTMENT_EGP.toLocaleString())})}
          >
            <div className="space-y-2">
              <Label htmlFor="adj-amount">{adminText("Amount (EGP) *")}</Label>
              <div className="relative">
                <Input
                  id="adj-amount"
                  type="number"
                  min="0.01"
                  max={MAX_ADJUSTMENT_EGP}
                  step="0.01"
                  placeholder="0.00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="text-right font-mono text-lg pe-12"
                  disabled={isPending}
                  required
                  autoFocus
                />
                <span className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">{adminText("EGP")}</span>
              </div>
              <p className="text-xs text-muted-foreground">{adminText("Up to") + " "}{MAX_ADJUSTMENT_EGP.toLocaleString()}{" " + adminText("EGP per adjustment (stored in piastres).")}</p>
            </div>

            {amount && isValidAmount && (
              <Alert variant="secondary" className="mb-0">
                <AlertDescription className="text-sm flex items-center justify-between">
                  <span>{adminText("New Balance Preview:")}</span>
                  <span className={newBalancePiastres >= 0 ? 'text-green-600 font-bold font-mono' : 'text-red-600 font-bold font-mono'}>
                    {formatPiastres(newBalancePiastres)}
                  </span>
                </AlertDescription>
              </Alert>
            )}
          </Section>

          <Section
            icon={<ShieldCheck className="h-4 w-4" />}
            title={adminText("Reason & Confirmation")}
            description={adminText("Document why this change is needed and confirm your identity.")}
          >
            <div className="space-y-2">
              <Label htmlFor="adj-reason">{adminText("Reason * (5–300 chars)")}</Label>
              <Input
                id="adj-reason"
                placeholder={adminText("e.g., Manual correction for transfer fee")}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                minLength={5}
                maxLength={300}
                disabled={isPending}
                required
              />
              <p className="text-xs text-muted-foreground">{adminText("Visible to the provider on their ledger.")}</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="adj-password" className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-muted-foreground" />{adminText("Current Password *")}</Label>
              <Input
                id="adj-password"
                type="password"
                placeholder={adminText("Enter your password to confirm")}
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                disabled={isPending}
                required
                autoComplete="current-password"
              />
            </div>

            <Alert variant="destructive" className="mb-0">
              <AlertTriangle className="h-4 w-4" />
              <AlertDescription className="text-xs">{adminText("Ledger entries are append-only and cannot be edited or deleted once posted.")}</AlertDescription>
            </Alert>
          </Section>
        </div>

        <DialogFooter className="mt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>{adminText("Cancel")}</Button>
          <Button type="submit" disabled={isPending} className="gap-1">
            {isPending ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : type === 'credit' ? (
              <Plus className="h-3.5 w-3.5" />
            ) : (
              <Minus className="h-3.5 w-3.5" />
            )}
            {type === 'credit' ? adminText("Credit") : adminText("Debit")}{" " + adminText("Balance")}</Button>
        </DialogFooter>
      </form>
    </DialogContent>
  )
}

function Section({
  icon,
  title,
  description,
  children,
}: {
  icon: React.ReactNode
  title: string
  description?: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-xl border bg-muted/20 p-4">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-secondary text-secondary-foreground">
          {icon}
        </span>
        <div className="space-y-0.5">
          <h3 className="text-sm font-semibold leading-none">{title}</h3>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      <div className="mt-3.5 space-y-4">{children}</div>
    </section>
  )
}
