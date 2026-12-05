import { CircleAlert } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { tokens } from './tokens';

/**
 * Label + control + hint + error, wired for screen readers.
 * children is a function that receives the a11y props for the control.
 */
export function Field({ id, label, hint, error, children, className }) {
  const hintId = hint ? `${id}-hint` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [errorId, hintId].filter(Boolean).join(' ') || undefined;

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cn('text-sm leading-5 font-medium', tokens.textSecondary)}>
        {label}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy })}
      {hint && !error ? (
        <p id={hintId} className={cn('text-sm leading-5', tokens.textMuted)}>
          {hint}
        </p>
      ) : null}
      {error ? (
        <p id={errorId} className={cn('flex items-start gap-1.5 text-sm leading-5', tokens.textError)}>
          <CircleAlert aria-hidden="true" className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          <span>{error}</span>
        </p>
      ) : null}
    </div>
  );
}
