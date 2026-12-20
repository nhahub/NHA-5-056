import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/** One number with its label. The value is the loudest thing; the icon only helps scanning. */
export function StatTile({ icon: Icon, label, value, hint, className }) {
  return (
    <div className={cn('flex min-w-0 flex-col gap-3 rounded-2xl border p-4', tokens.surface, tokens.border, className)}>
      <div className="flex items-start justify-between gap-2">
        <span className={cn('min-w-0 text-sm leading-5 font-medium', tokens.textSecondary)}>{label}</span>
        {Icon ? (
          <span aria-hidden="true" className={cn('flex size-8 shrink-0 items-center justify-center rounded-lg', tokens.surfaceAlt)}>
            <Icon className={cn('size-4', tokens.textSecondary)} strokeWidth={1.75} />
          </span>
        ) : null}
      </div>
      <div className="min-w-0">
        <p className={cn('truncate text-2xl leading-8 font-semibold tabular-nums', tokens.text)}>{value}</p>
        {hint ? <p className={cn('mt-0.5 truncate text-xs leading-[18px]', tokens.textMuted)}>{hint}</p> : null}
      </div>
    </div>
  );
}
