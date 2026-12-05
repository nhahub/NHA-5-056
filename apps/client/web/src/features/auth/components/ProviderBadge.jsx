import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

export function ProviderBadge({ label }) {
  return (
    <span
      className={cn(
        'mb-4 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm leading-5 font-medium',
        tokens.surface,
        tokens.border,
        tokens.textSecondary,
      )}
    >
      <span aria-hidden="true" className={cn('size-1.5 rounded-full', tokens.fillBrand)} />
      {label}
    </span>
  );
}
