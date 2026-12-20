'use client';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRouter } from '@/i18n/navigation';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

/**
 * One step back: to the page the person came from on this site, or to `fallback` when they opened
 * this page directly (a shared link, a new tab).
 */
export function BackButton({ fallback = '/providers', className }) {
  const t = useTranslations('patient.discovery');
  const locale = useLocale();
  const router = useRouter();
  const Arrow = locale === 'ar' ? ArrowRight : ArrowLeft;

  function goBack() {
    let cameFromHere = false;
    try {
      // Reached by an in-app link: the document the browser loaded is another page of the site.
      const loaded = performance.getEntriesByType('navigation')[0]?.name;
      const inApp = Boolean(loaded) && loaded !== window.location.href;
      // Or a full page load from another page of the site.
      const fromSite = Boolean(document.referrer) && new URL(document.referrer).origin === window.location.origin;
      cameFromHere = inApp || fromSite;
    } catch {
      cameFromHere = false;
    }
    if (cameFromHere && window.history.length > 1) router.back();
    else router.push(fallback);
  }

  return (
    <button
      type="button"
      onClick={goBack}
      className={cn(
        'group inline-flex h-10 items-center gap-2 rounded-full border border-line bg-surface ps-2 pe-4 text-sm font-semibold text-content shadow-sm transition-[border-color,background-color,transform] duration-200 hover:border-line-strong hover:bg-surface-secondary active:scale-[0.97]',
        tokens.focusRing,
        className,
      )}
    >
      <span className="inline-flex size-7 items-center justify-center rounded-full bg-surface-secondary transition-transform duration-300 group-hover:-translate-x-0.5 rtl:group-hover:translate-x-0.5">
        <Arrow aria-hidden="true" className="size-4" strokeWidth={2.2} />
      </span>
      {t('back')}
    </button>
  );
}
