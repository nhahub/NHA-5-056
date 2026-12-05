import { cn } from '@/lib/utils/cn';
import { tokens } from './tokens';

export function Input({ className, invalid = false, ...props }) {
  return (
    <input
      className={cn(
        'h-11 w-full rounded-lg border px-3.5 text-base shadow-xs outline-none',
        'transition-[border-color,box-shadow] duration-150 ease-out',
        'disabled:cursor-not-allowed disabled:opacity-60',
        tokens.surface,
        tokens.text,
        tokens.placeholder,
        invalid ? tokens.fieldInvalid : cn(tokens.borderInput, tokens.fieldFocus),
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}
