/**
 * src/components/shared/AccountStatusDialog.tsx
 * ------------------------------------------------------------------
 * Suspend or reactivate a patient's or provider's account. A reason (5–500 characters) is required: it is stored
 * in the audit log with the change. Suspension stops sign-in and ends the person's open sessions at once.
 */

import { useId, useState } from 'react';
import { Loader2, ShieldOff, ShieldCheck } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAdminLocale } from '@/features/services/i18n';

export const REASON_MIN = 5;
export const REASON_MAX = 500;

interface AccountStatusDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** true: the account is active now, so the dialog suspends it; false: it reactivates it */
  active: boolean;
  /** "patient" or "provider", for the wording */
  kind: 'patient' | 'provider';
  name: string;
  /** Resolves to an error message, or null when the change was saved */
  onConfirm: (reason: string) => Promise<string | null>;
}

export function AccountStatusDialog({ open, onOpenChange, active, kind, name, onConfirm }: AccountStatusDialogProps) {
  const { t } = useAdminLocale();
  const id = useId();
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const length = reason.trim().length;
  const valid = length >= REASON_MIN && length <= REASON_MAX;

  const close = (next: boolean) => {
    if (saving) return;
    if (!next) {
      setReason('');
      setError(null);
    }
    onOpenChange(next);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid || saving) return;
    setSaving(true);
    setError(null);
    const message = await onConfirm(reason.trim());
    setSaving(false);
    if (message) {
      setError(message);
      return;
    }
    setReason('');
    onOpenChange(false);
  };

  const who = kind === 'patient' ? t('patient', 'المريض') : t('provider', 'مقدم الخدمة');

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent className="max-w-lg">
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              {active ? <ShieldOff className="h-5 w-5 text-destructive" aria-hidden="true" /> : <ShieldCheck className="h-5 w-5 text-green-600" aria-hidden="true" />}
              {active ? t(`Suspend ${name}'s account?`, `إيقاف حساب ${name}؟`) : t(`Reactivate ${name}'s account?`, `إعادة تفعيل حساب ${name}؟`)}
            </DialogTitle>
            <DialogDescription>
              {active
                ? t(
                    `The ${who} will be signed out everywhere and cannot sign in until the account is reactivated. Bookings and history are kept.`,
                    `سيتم تسجيل خروج ${who} من جميع الأجهزة، ولن يتمكن من تسجيل الدخول حتى يُعاد تفعيل الحساب. تبقى الحجوزات والسجل محفوظة.`,
                  )
                : t(`The ${who} will be able to sign in again.`, `سيتمكن ${who} من تسجيل الدخول مرة أخرى.`)}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-2">
            <Label htmlFor={`${id}-reason`}>{t('Reason (saved in the audit log)', 'السبب (يُحفظ في سجل التدقيق)')}</Label>
            <Textarea
              id={`${id}-reason`}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              rows={4}
              maxLength={REASON_MAX}
              aria-invalid={length > 0 && !valid ? true : undefined}
              aria-describedby={`${id}-hint`}
              placeholder={active ? t('For example: repeated reports of verbal abuse (case 1234)', 'مثال: بلاغات متكررة عن إساءة لفظية (البلاغ 1234)') : t('For example: the investigation found no violation', 'مثال: لم يثبت التحقيق وجود مخالفة')}
            />
            <p id={`${id}-hint`} className="text-xs text-muted-foreground tabular-nums">
              {t(`${REASON_MIN} to ${REASON_MAX} characters · ${length}/${REASON_MAX}`, `من ${REASON_MIN} إلى ${REASON_MAX} حرفًا · ${length}/${REASON_MAX}`)}
            </p>
          </div>

          {error ? (
            <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
              {error}
            </p>
          ) : null}

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => close(false)} disabled={saving}>
              {t('Cancel', 'إلغاء')}
            </Button>
            <Button type="submit" variant={active ? 'destructive' : 'default'} disabled={!valid || saving} className="gap-2">
              {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {active ? t('Suspend account', 'إيقاف الحساب') : t('Reactivate account', 'تفعيل الحساب')}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
