import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils/cn';
import { tokens } from './tokens';

/** Native select (best on phones), styled like Input. options: [{ value, label }] */
export function Select({ className, invalid = false, options = [], placeholder, ...props }) {
  return (
    <div className="relative">
      <select
        className={cn(
          'h-11 w-full appearance-none rounded-lg border ps-3.5 pe-10 text-base shadow-xs outline-none',
          'transition-[border-color,box-shadow] duration-150 ease-out',
          'disabled:cursor-not-allowed disabled:opacity-60',
          tokens.surface,
          tokens.text,
          invalid ? tokens.fieldInvalid : cn(tokens.borderInput, tokens.fieldFocus),
          className,
        )}
        aria-invalid={invalid || undefined}
        {...props}
      >
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className={cn('pointer-events-none absolute inset-y-0 end-3 my-auto size-4', tokens.textMuted)}
        strokeWidth={2}
      />
    </div>
  );
}
