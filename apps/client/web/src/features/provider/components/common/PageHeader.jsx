import { ArrowLeft } from 'lucide-react';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';

/** Page title (with one accent word), optional subtitle, back link and actions. Works in server and client trees. */
export function PageHeader({ title, subtitle, backHref, backLabel, actions, className }) {
  return (
    <header className={cn('mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {backHref ? (
          <Link
            href={backHref}
            className={cn(
              'mb-3 inline-flex items-center gap-1.5 rounded-md text-sm font-semibold transition-colors',
              tokens.quietLink,
              tokens.focusRing,
            )}
          >
            <ArrowLeft aria-hidden="true" className="size-4 rtl:rotate-180" strokeWidth={2} />
            {backLabel}
          </Link>
        ) : null}
        <h1 className={cn('text-[26px] leading-9 font-semibold tracking-tight text-balance sm:text-[30px] sm:leading-10', tokens.text)}>
          {title}
        </h1>
        {subtitle ? <p className={cn('mt-1.5 text-base leading-6 text-pretty', tokens.textSecondary)}>{subtitle}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  );
}
