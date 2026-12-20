'use client';

import { OTPInput, REGEXP_ONLY_DIGITS } from 'input-otp';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { OTP_LENGTH } from '../constants';
import { toWesternDigits } from '../utils/phone';

const HALF = Math.ceil(OTP_LENGTH / 2);

export function OtpInput({ ref, id, value, onChange, onComplete, disabled, invalid, label, describedBy }) {
  return (
    <div dir="ltr">
      <OTPInput
        ref={ref}
        id={id}
        maxLength={OTP_LENGTH}
        value={value}
        onChange={(next) => onChange(toWesternDigits(next))}
        onComplete={onComplete}
        pasteTransformer={(text) => toWesternDigits(text).replace(/\D/g, '')}
        disabled={disabled}
        pattern={REGEXP_ONLY_DIGITS}
        inputMode="numeric"
        autoComplete="one-time-code"
        aria-label={label}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
        containerClassName={cn('flex items-center gap-2', invalid && 'auth-shake')}
        render={({ slots }) => (
          <>
            <div className="flex flex-1 gap-2">
              {slots.slice(0, HALF).map((slot, index) => (
                <OtpSlot key={index} {...slot} invalid={invalid} />
              ))}
            </div>
            <span aria-hidden="true" className={cn('text-2xl leading-none', tokens.textMuted)}>
              -
            </span>
            <div className="flex flex-1 gap-2">
              {slots.slice(HALF).map((slot, index) => (
                <OtpSlot key={HALF + index} {...slot} invalid={invalid} />
              ))}
            </div>
          </>
        )}
      />
    </div>
  );
}

function OtpSlot({ char, hasFakeCaret, isActive, invalid }) {
  return (
    <div
      className={cn(
        'relative flex h-16 min-w-0 flex-1 items-center justify-center rounded-lg border text-[32px] leading-none font-medium tabular-nums shadow-xs',
        'transition-[border-color,box-shadow] duration-150 ease-out',
        tokens.surface,
        tokens.textBrand,
        invalid ? tokens.fieldInvalid : isActive ? tokens.fieldActive : tokens.borderInput,
      )}
    >
      {char}
      {hasFakeCaret ? (
        <span aria-hidden="true" className={cn('auth-caret absolute h-8 w-px', tokens.fillBrand)} />
      ) : null}
    </div>
  );
}
