import '@/features/providers/styles/provider-card.css';
import { Link } from '@/i18n/navigation';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/**
 * The banner at the top of the browse pages (services, providers): brand gradient, a drifting line
 * pattern and a warm glow, with the page title in white and up to two links.
 * links: [{ href, label, solid?, icon?, flip? }] — flip mirrors a direction icon in Arabic.
 */
export function PageHero({ eyebrow, title, subtitle, links = [] }) {
  return (
    <header className="tg-hero px-6 py-8 sm:px-10 sm:py-11">
      {eyebrow ? <p className="text-sm font-semibold text-white/80">{eyebrow}</p> : null}
      <h1 className="mt-2 max-w-[28ch] text-[28px] leading-9 font-semibold sm:text-[38px] sm:leading-[46px]">{title}</h1>
      {subtitle ? <p className="mt-3 max-w-[60ch] text-base leading-7 text-white/85">{subtitle}</p> : null}
      {links.length ? (
        <div className="mt-6 flex flex-wrap gap-2.5">
          {links.map(({ href, label, solid, icon: Icon, flip }) => (
            <Link key={href} href={href} className={cn('tg-hero-link', solid && 'tg-hero-link--solid', tokens.focusRing)}>
              {Icon ? <Icon aria-hidden="true" className={cn('size-4', flip && 'rtl:-scale-x-100')} strokeWidth={2} /> : null}
              {label}
            </Link>
          ))}
        </div>
      ) : null}
    </header>
  );
}
