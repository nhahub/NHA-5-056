'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { Sheet } from '../common/Sheet';

const REASONS = ['busy', 'far', 'notSuitable', 'other'];

/**
 * Polite decline (or cancel, for an accepted visit) with a reason.
 * mode: 'decline' (pending request) | 'cancel' (accepted visit) — same keys, different wording.
 */
export function DeclineSheet({ open, onOpenChange, onConfirm, pending, mode = 'decline' }) {
  const t = useTranslations(mode === 'cancel' ? 'provider.visits.cancelSheet' : 'provider.requests.decline');
  const tc = useTranslations('provider.actions');
  const [reason, setReason] = useState('busy');
  const [note, setNote] = useState('');
  const needsNote = reason === 'other';
  const canSubmit = !needsNote || note.trim().length >= 3;

  function confirm() {
    const text = needsNote ? note.trim() : t(`reasons.${reason}`);
    onConfirm(text);
  }

  return (
    <Sheet
      open={open}
      onOpenChange={onOpenChange}
      title={t('title')}
      description={t('subtitle')}
      closeLabel={tc('close')}
      footer={
        <>
          <Button variant="secondary" size="md" onClick={() => onOpenChange(false)}>
            {tc('cancel')}
          </Button>
          <Button variant="ink" size="md" onClick={confirm} disabled={!canSubmit} loading={pending}>
            {t('confirm')}
          </Button>
        </>
      }
    >
      <fieldset className="flex flex-col gap-2">
        <legend className="sr-only">{t('legend')}</legend>
        {REASONS.map((key) => (
          <label
            key={key}
            className={cn(
              'flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors',
              tokens.choiceChecked,
              tokens.choiceFocus,
              tokens.border,
              tokens.text,
            )}
          >
            <input
              type="radio"
              name="decline-reason"
              value={key}
              checked={reason === key}
              onChange={() => setReason(key)}
              className={cn('size-4', tokens.controlAccent)}
            />
            {t(`reasons.${key}`)}
          </label>
        ))}
      </fieldset>
      {needsNote ? (
        <div className="mt-3">
          <label htmlFor="decline-note" className="sr-only">
            {t('noteLabel')}
          </label>
          <Textarea
            id="decline-note"
            value={note}
            maxLength={200}
            placeholder={t('notePlaceholder')}
            onChange={(event) => setNote(event.target.value)}
            autoFocus
          />
        </div>
      ) : null}
    </Sheet>
  );
}
