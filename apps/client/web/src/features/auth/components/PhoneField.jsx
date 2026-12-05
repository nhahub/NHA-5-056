'use client';

import { useId } from 'react';
import { Controller } from 'react-hook-form';
import { Field } from '@/components/ui/Field';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { formatPhoneInput } from '../utils/phone';

/** Fixed +20 prefix, LTR in every language, digits grouped while typing. */
export function PhoneField({ control, name = 'phone', label, error, disabled }) {
  const id = useId();

  return (
    <Field id={id} label={label} error={error}>
      {(a11y) => (
        <Controller
          control={control}
          name={name}
          render={({ field }) => (
            <div
              dir="ltr"
              className={cn(
                'flex h-11 items-center rounded-lg border shadow-xs transition-[border-color,box-shadow] duration-150 ease-out',
                tokens.surface,
                error ? tokens.fieldInvalidWithin : cn(tokens.borderInput, tokens.fieldFocusWithin),
                disabled && 'opacity-60',
              )}
            >
              <span className={cn('flex h-full items-center ps-3.5 pe-3 text-base tabular-nums', tokens.textSecondary)}>
                +20
              </span>
              <span aria-hidden="true" className={cn('h-5 w-px', tokens.divider)} />
              <input
                {...a11y}
                ref={field.ref}
                name={field.name}
                value={field.value ?? ''}
                onBlur={field.onBlur}
                onChange={(event) => field.onChange(formatPhoneInput(event.target.value))}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                placeholder="010 1234 5678"
                disabled={disabled}
                className={cn(
                  'h-full min-w-0 flex-1 bg-transparent px-3 text-base tracking-wide tabular-nums outline-none',
                  tokens.text,
                  tokens.placeholder,
                )}
              />
            </div>
          )}
        />
      )}
    </Field>
  );
}
