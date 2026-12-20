'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

export function PasswordField({ id, label, hint, error, registration, autoComplete = 'current-password', disabled, children }) {
  const t = useTranslations('auth.fields');
  const [visible, setVisible] = useState(false);

  return (
    <Field id={id} label={label} hint={hint} error={error}>
      {(a11y) => (
        <>
          {/* Follows the page direction: in Arabic the dots sit on the right and the toggle on the left */}
          <div className="relative">
            <Input
              {...a11y}
              {...registration}
              type={visible ? 'text' : 'password'}
              autoComplete={autoComplete}
              invalid={Boolean(error)}
              disabled={disabled}
              className="pe-11"
            />
            <button
              type="button"
              onClick={() => setVisible((value) => !value)}
              aria-label={visible ? t('hidePassword') : t('showPassword')}
              aria-pressed={visible}
              aria-controls={id}
              className={cn(
                'absolute inset-y-0 end-1 my-auto flex size-9 items-center justify-center rounded-md transition-colors',
                tokens.textMuted,
                tokens.hoverFill,
                tokens.focusRing,
              )}
            >
              {visible ? (
                <EyeOff aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
              ) : (
                <Eye aria-hidden="true" className="size-[18px]" strokeWidth={1.75} />
              )}
            </button>
          </div>
          {children}
        </>
      )}
    </Field>
  );
}
