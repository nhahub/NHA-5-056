import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/** Small framed icon above a step title. */
export function FeaturedIcon({ icon: Icon, tone = 'neutral', className }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        'mb-6 flex size-12 items-center justify-center rounded-[10px]',
        tone === 'brand' ? tokens.featuredIconBrand : cn(tokens.featuredIcon, 'shadow-xs'),
        className,
      )}
    >
      <Icon className="size-6" strokeWidth={1.75} />
    </span>
  );
}
