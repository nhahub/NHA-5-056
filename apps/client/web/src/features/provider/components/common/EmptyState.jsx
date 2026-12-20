import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/** Calm empty state: three brand shapes, a title, a line of help and one action. */
export function EmptyState({ icon: Icon, title, description, action, compact = false, className }) {
  return (
    <div className={cn('flex flex-col items-center text-center', compact ? 'py-8' : 'py-12', className)}>
      <div aria-hidden="true" className="pv-shapes mb-5">
        <span className="pv-shape pv-shape--arch" />
        <span className="pv-shape pv-shape--circle">
          {Icon ? <Icon className={cn('size-5', tokens.textBrand)} strokeWidth={1.75} /> : null}
        </span>
        <span className="pv-shape pv-shape--leaf" />
      </div>
      <p className={cn('text-base leading-6 font-semibold', tokens.text)}>{title}</p>
      {description ? (
        <p className={cn('mt-1 max-w-[340px] text-sm leading-[22px] text-pretty', tokens.textSecondary)}>{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
