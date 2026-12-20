import { cn } from '@/lib/utils/cn';

/** Two canonical artworks; theme changes only the ink, never the geometry or direction. */
export function BrandLogo({ compact = false, onDark = false, className, decorative = false }) {
  return <span role={decorative ? undefined : 'img'} aria-hidden={decorative || undefined}
    aria-label={decorative ? undefined : 'Tabibi Go'}
    className={cn('tg-brand-logo', compact ? 'tg-brand-icon' : 'tg-brand-wordmark', onDark && 'tg-brand-on-dark', className)} />;
}
