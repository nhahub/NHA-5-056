import { cn } from '@/lib/utils/cn';
import { tokens } from './tokens';

export function Textarea({ className, invalid = false, rows = 4, ...props }) {
  return (
    <textarea
      rows={rows}
      className={cn(
        'min-h-24 w-full resize-y rounded-lg border px-3.5 py-2.5 text-base leading-6 shadow-xs outline-none',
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
