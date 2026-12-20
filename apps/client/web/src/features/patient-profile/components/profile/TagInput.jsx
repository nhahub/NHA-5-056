'use client';

import { useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { addListItem } from '../../lib/profile-form.mjs';

/**
 * A short list the patient types item by item (conditions, allergies, medications...). Enter or "Add" adds an
 * item; each chip has its own remove button. `none` (optional) is the explicit "nothing to list" answer.
 */
export function TagInput({ id, label, hint, items, onChange, placeholder, none, error }) {
  const t = useTranslations('patient.profile');
  const [text, setText] = useState('');
  const [problem, setProblem] = useState(null);
  const disabled = Boolean(none?.checked);

  function add() {
    const [next, issue] = addListItem(items, text);
    setProblem(issue);
    if (!issue) {
      if (next !== items) onChange(next);
      setText('');
    }
  }

  const message = problem ? t(`errors.${problem}`) : error;
  const describedBy = [message ? `${id}-error` : null, hint ? `${id}-hint` : null].filter(Boolean).join(' ') || undefined;

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className={cn('mb-1.5 text-sm leading-5 font-medium', tokens.textSecondary)}>{label}</legend>
      {items.length ? (
        <ul className="flex flex-wrap gap-2">
          {items.map((item) => (
            <li key={item} className={cn('inline-flex max-w-full items-center gap-1 rounded-full border py-1 ps-3 pe-1 text-sm', tokens.border, tokens.surfaceAlt, tokens.text)}>
              <span className="truncate" dir="auto">{item}</span>
              <button
                type="button"
                onClick={() => onChange(items.filter((value) => value !== item))}
                className={cn('inline-flex size-6 shrink-0 items-center justify-center rounded-full', tokens.ghostButton, tokens.focusRing)}
                aria-label={t('medical.removeItem', { item })}
              >
                <X aria-hidden="true" className="size-3.5" strokeWidth={2} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
      {!disabled ? (
        <div className="flex gap-2">
          <Input
            id={id}
            dir="auto"
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setProblem(null);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                add();
              }
            }}
            maxLength={80}
            placeholder={placeholder}
            invalid={Boolean(message)}
            aria-describedby={describedBy}
          />
          <Button type="button" size="md" variant="secondary" onClick={add} disabled={!text.trim()} className="h-11 shrink-0">
            <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
            {t('medical.add')}
          </Button>
        </div>
      ) : null}
      {none ? (
        <label className={cn('inline-flex w-fit cursor-pointer items-center gap-2 text-sm', tokens.textSecondary)}>
          <input
            type="checkbox"
            className={cn('size-4 rounded', tokens.controlAccent)}
            checked={none.checked}
            onChange={(event) => none.onChange(event.target.checked)}
          />
          {none.label}
        </label>
      ) : null}
      {hint && !message ? <p id={`${id}-hint`} className={cn('text-sm', tokens.textMuted)}>{hint}</p> : null}
      {message ? <p id={`${id}-error`} className={cn('text-sm', tokens.textError)}>{message}</p> : null}
    </fieldset>
  );
}
