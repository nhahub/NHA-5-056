'use client';

import { ArrowRight, Stethoscope } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { tokens } from '@/components/ui/tokens';
import { pickLocalized } from '@/features/provider/lib/catalog';
import { formatMoney, formatNumber } from '@/features/provider/lib/format';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { PATIENT_ROUTES, serviceRoute } from '../../constants/routes';
import { useFeaturedServices } from '../../hooks/usePatientData';
import { patientTokens } from '../../styles/patient-tokens';

// One long flat line with two wide, realistic heartbeats (P wave, sharp R spike, T wave).
const PULSE_PATH =
  'M0 250 H230 C240 250 245 232 258 232 C270 232 274 250 288 250 H312 L322 262 L342 140 L362 300 L376 250 H406 C426 250 434 214 458 214 C482 214 490 250 512 250 H650 C660 250 665 232 678 232 C690 232 694 250 708 250 H732 L742 262 L762 140 L782 300 L796 250 H826 C846 250 854 214 878 214 C902 214 910 250 932 250 H1000';

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(true);
  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setReduced(query.matches);
    const onChange = () => setReduced(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function PulseArt() {
  const reduced = usePrefersReducedMotion();
  return (
    <>
      <svg
        aria-hidden="true"
        viewBox="0 0 1000 340"
        fill="none"
        preserveAspectRatio="none"
        className="pt-hero-art pointer-events-none absolute inset-0 size-full opacity-25 rtl:-scale-x-100"
      >
        <circle cx="840" cy="70" r="150" stroke="currentColor" strokeWidth="1.5" />
        <path d={PULSE_PATH} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <svg
        aria-hidden="true"
        viewBox="0 0 1000 340"
        fill="none"
        preserveAspectRatio="none"
        className="pt-hero-art pointer-events-none absolute inset-0 size-full rtl:-scale-x-100"
      >
        <defs>
          <linearGradient id="pt-pulse-glow" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="1000" y2="0">
            <stop offset="0" stopColor="#2fb9a8" stopOpacity="0.35" />
            <stop offset="1" stopColor="#8ff3e3" stopOpacity="1" />
          </linearGradient>
        </defs>
        {reduced ? null : (
          <path
            d={PULSE_PATH}
            pathLength="1"
            stroke="url(#pt-pulse-glow)"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="pt-pulse-glow"
          />
        )}
      </svg>
    </>
  );
}

/**
 * Teal hero banner: headline, "Browse services" CTA, and up to two real featured services from
 * the catalog API. When the API returns no featured services the right column is simply hidden.
 */
export function HeroBanner() {
  const t = useTranslations('patient.hero');
  const locale = useLocale();
  const services = useFeaturedServices();
  const items = services.data ?? [];

  return (
    <section aria-label={t('label')} className={cn('relative overflow-hidden rounded-3xl p-5 lg:p-6', patientTokens.hero)}>
      <PulseArt />

      <div className="relative z-10 grid items-center gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-3 lg:col-span-6">
          <h1 className="text-2xl leading-8 font-semibold text-balance lg:text-[28px] lg:leading-9">{t('title')}</h1>
          <p className={cn('max-w-2xl text-sm leading-5', patientTokens.heroText)}>{t('body')}</p>
          <div className="pt-1">
            <Link
              href={PATIENT_ROUTES.browse}
              className={cn(
                'inline-flex min-h-10 items-center justify-center gap-2 rounded-full px-5 text-sm font-semibold',
                patientTokens.heroButton,
                tokens.focusRing,
              )}
            >
              {t('cta')}
              <ArrowRight aria-hidden="true" className="size-4 rtl:-scale-x-100" />
            </Link>
          </div>
        </div>

        {items.length > 0 ? (
          <ul className="flex flex-col items-center justify-end gap-4 sm:flex-row lg:col-span-6">
            {items.map((service, index) => {
              const title = pickLocalized(service.nameAr, service.nameEn, locale) || service.title || '';
              const price = service.minPrice ?? service.price;
              return (
                <li
                  key={service.id}
                  className={cn(
                    'pt-hero-card relative w-full max-w-56 rounded-2xl p-3 shadow-xl',
                    patientTokens.heroCard,
                    index % 2 === 0 ? '-rotate-3' : 'rotate-3',
                  )}
                >
                  <Link href={serviceRoute(service.id)} className={cn('block rounded-xl', tokens.focusRing)}>
                    <span className={cn('flex h-20 items-center justify-center overflow-hidden rounded-xl', patientTokens.toneBrand)}>
                      {service.imageUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={service.imageUrl} alt="" className="size-full object-cover" aria-hidden="true" />
                      ) : (
                        <Stethoscope aria-hidden="true" className="size-8" strokeWidth={1.5} />
                      )}
                    </span>
                    <span className="mt-2.5 block px-1 text-[15px] leading-5 font-semibold">{title}</span>
                    <span className="mt-1 flex items-center justify-between gap-2 px-1 pb-1 font-mono text-xs font-medium">
                      {price != null ? (
                        <span className={tokens.textBrand}>
                          {t('from', {
                            price:
                              locale === 'ar'
                                ? formatMoney(price, locale, service.currency)
                                : `${price} ${service.currency}`,
                          })}
                        </span>
                      ) : null}
                      {service.ratingAvg != null && service.ratingAvg > 0 ? (
                        <span className={cn('inline-flex items-center gap-1', tokens.textMuted)}>
                          <span aria-hidden="true">★</span>
                          {formatNumber(service.ratingAvg, locale, { maximumFractionDigits: 1 })}
                        </span>
                      ) : null}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </section>
  );
}
