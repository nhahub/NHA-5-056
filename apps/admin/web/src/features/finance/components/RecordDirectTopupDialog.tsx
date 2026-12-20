
import { useAdminLocale as useAdminTextLocale } from '@/features/services/i18n'
/**
 * src/features/finance/components/RecordDirectTopupDialog.tsx
 * ------------------------------------------------------------------
 * Dialog for recording a direct bank top-up (POST /balance/top-ups).
 * Enforces backend rules: min 200 EGP (20,000 piastres), valid transferReference,
 * and `currentPassword` for reauthentication.
 */

import * as React from 'react'
import {
  Loader2,
  AlertTriangle,
  CheckCircle,
  Search,
  Lock,
  User,
  Coins,
  ShieldCheck,
} from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { formatPiastres } from '@/lib/format'
import { useGetProvidersQuery } from '../api/endpoints'
import { toast } from 'sonner'

interface RecordDirectTopupDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (data: {
    providerId: string
    amount: number // piastres
    transferReference: string
    currentPassword: string
  }) => Promise<boolean> | void
  isPending: boolean
  defaultProvider?: { id: string; name: string } | null
}

const MIN_TOPUP_EGP = 200
const MAX_TOPUP_EGP = 1000000
const REFERENCE_REGEX = /^[A-Za-z0-9 _/-]{3,64}$/

export function RecordDirectTopupDialog({
  open,
  onOpenChange,
  onSubmit,
  isPending,
  defaultProvider,
}: RecordDirectTopupDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <RecordDirectTopupDialogBody
          key={defaultProvider?.id ?? 'select-provider'}
          defaultProvider={defaultProvider ?? null}
          onSubmit={onSubmit}
          onClose={() => onOpenChange(false)}
          isPending={isPending}
        />
      )}
    </Dialog>
  )
}

function RecordDirectTopupDialogBody({
  defaultProvider,
  onSubmit,
  onClose,
  isPending,
}: {
  defaultProvider: { id: string; name: string } | null
  onSubmit: (data: {
    providerId: string
    amount: number
    transferReference: string
    currentPassword: string
  }) => Promise<boolean> | void
  onClose: () => void
  isPending: boolean
}) {
  const { text: adminText } = useAdminTextLocale()

  const [providerId, setProviderId] = React.useState(defaultProvider?.id ?? '')
  const [amount, setAmount] = React.useState('')
  const [transferReference, setTransferReference] = React.useState('')
  const [currentPassword, setCurrentPassword] = React.useState('')
  const [searchQuery, setSearchQuery] = React.useState('')

  const { data: providersData, isLoading: providersLoading } = useGetProvidersQuery(
    {
      limit: 100,
      q: searchQuery.trim() || undefined,
    },
    { skip: !!defaultProvider },
  )

  const providers = providersData?.providers ?? []
  const amountValue = parseFloat(amount)
  const isValidAmount = !isNaN(amountValue) && amountValue >= MIN_TOPUP_EGP && amountValue <= MAX_TOPUP_EGP

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!providerId) {
      toast.error(adminText("Please select a provider"))
      return
    }

    if (!isValidAmount) {
      toast.error(adminText("Amount must be between {p0} and {p1} EGP", {p0: String(MIN_TOPUP_EGP), p1: String(MAX_TOPUP_EGP.toLocaleString())}))
      return
    }

    const cleanRef = transferReference.trim()
    if (!REFERENCE_REGEX.test(cleanRef)) {
      toast.error(adminText("Transfer reference must be 3–64 characters (letters, digits, spaces, -, _ or /)"))
      return
    }

    if (!currentPassword.trim()) {
      toast.error(adminText("Please enter your current password to confirm"))
      return
    }

    const ok = await onSubmit({
      providerId,
      amount: Math.round(amountValue * 100),
      transferReference: cleanRef,
      currentPassword,
    })
    if (ok) {
      onClose()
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
        <DialogTitle>{adminText("Record Direct Top-up")}</DialogTitle>
        <DialogDescription>{adminText("Record a confirmed bank transfer directly for a provider (creates a recorded top-up and ledger entry).")}</DialogDescription>
      </DialogHeader>

      <form onSubmit={handleSubmit} className="flex min-h-0 flex-col">
        <div
          role="region"
          tabIndex={0}
          aria-label={adminText("Record direct top-up form")}
          className="min-h-0 flex-1 space-y-5 overflow-y-auto pe-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
        >
          <Section
            icon={<User className="h-4 w-4" />}
            title={adminText("Select Provider")}
            description={adminText("Choose the provider wallet that will receive this top-up.")}
          >
            <div className="space-y-2">
              <Label htmlFor="direct-provider">{adminText("Provider *")}</Label>
              {defaultProvider ? (
                <Alert variant="outline" className="mb-0">
                  <CheckCircle className="h-4 w-4 text-green-600" />
                  <AlertDescription className="text-sm font-medium">
                    {defaultProvider.name}{" " + adminText("(ID:") + " "}{defaultProvider.id.slice(-8)})
                  </AlertDescription>
                </Alert>
              ) : (
                <Select value={providerId} onValueChange={setProviderId}>
                  <SelectTrigger id="direct-provider">
                    <SelectValue placeholder={adminText("Select a provider...")} />
                  </SelectTrigger>
                  <SelectContent position="popper">
                    <div className="p-2">
                      <div className="relative">
                        <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                          placeholder={adminText("Filter by name...")}
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="ps-9"
                        />
                      </div>
                    </div>
                    {providersLoading ? (
                      <div className="py-2 px-3 text-sm text-muted-foreground">{adminText("Loading providers...")}</div>
                    ) : providers.length === 0 ? (
                      <div className="py-2 px-3 text-sm text-muted-foreground">{adminText("No providers found")}</div>
                    ) : (
                      providers.map((item) => (
                        <SelectItem key={item.provider.id} value={item.provider.id}>
                          {item.provider.fullName || item.provider.id.slice(-8)}
                          {item.provider.profession?.nameAr ? ` (${item.provider.profession.nameAr})` : ''} —{' '}
                          {formatPiastres(item.balance)}
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              )}
            </div>
          </Section>

          <Section
            icon={<Coins className="h-4 w-4" />}
            title={adminText("Transfer Details")}
            description={adminText("Enter the EGP amount received and the matching bank statement reference.")}
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="direct-amount">{adminText("Amount (EGP) *")}</Label>
                <div className="relative">
                  <Input
                    id="direct-amount"
                    type="number"
                    min={MIN_TOPUP_EGP}
                    max={MAX_TOPUP_EGP}
                    step="0.01"
                    placeholder="200.00"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    className="text-right font-mono text-lg pe-12"
                    disabled={isPending}
                    required
                    autoFocus={!!defaultProvider}
                  />
                  <span className="absolute end-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">{adminText("EGP")}</span>
                </div>
                <p className="text-xs text-muted-foreground">{adminText("Minimum") + " "}{MIN_TOPUP_EGP}{" " + adminText("EGP (20,000 piastres).")}</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="direct-ref">{adminText("Transfer Reference *")}</Label>
                <Input
                  id="direct-ref"
                  placeholder={adminText("e.g., TRF-2026-001234")}
                  value={transferReference}
                  onChange={(e) => setTransferReference(e.target.value)}
                  minLength={3}
                  maxLength={64}
                  disabled={isPending}
                  required
                />
                <p className="text-xs text-muted-foreground">{adminText("Unique bank statement reference (3–64 letters, digits, spaces, -, _ or /).")}</p>
              </div>
            </div>

            {amount && isValidAmount && (
              <Alert variant="default" className="mb-0 border-green-500/50 bg-green-500/10">
                <CheckCircle className="h-4 w-4 text-green-600" />
                <AlertDescription className="text-sm flex items-center justify-between">
                  <span>{adminText("Amount to Credit:")}</span>
                  <span className="text-green-600 font-bold font-mono">
                    +{formatPiastres(Math.round(amountValue * 100))}
                  </span>
                </AlertDescription>
              </Alert>
            )}
          </Section>

          <Section
            icon={<ShieldCheck className="h-4 w-4" />}
            title={adminText("Confirmation")}
            description={adminText("Confirm your identity to post this immutable ledger entry.")}
          >
            <div className="space-y-2">
              <Label htmlFor="direct-password" className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-muted-foreground" />{adminText("Current Password *")}</Label>
              <Input
                id="direct-password"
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
              <AlertDescription className="text-xs">{adminText("Direct top-up immediately credits the provider's balance and posts an immutable ledger entry.")}</AlertDescription>
            </Alert>
          </Section>
        </div>

        <DialogFooter className="mt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={isPending}>{adminText("Cancel")}</Button>
          <Button type="submit" disabled={isPending || !providerId} className="gap-1">
            {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle className="h-3.5 w-3.5" />}{adminText("Record Direct Top-up")}</Button>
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
