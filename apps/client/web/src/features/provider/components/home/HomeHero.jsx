'use client';

import { Clock3, ShieldCheck, Stethoscope } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { cn } from '@/lib/utils/cn';
import { PROVIDER_ROUTES } from '../../constants/routes';
import { useNow } from '../../hooks/useNow';
import { toCardModel } from '../../lib/card-model';
import { cairoHour, formatDate } from '../../lib/format';
import { ProviderBadge } from '../card/ProviderBadge';
import { badgeLabels } from '../card/badge-labels';
import { AvailabilitySwitch, canToggleAvailability } from './AvailabilitySwitch';

/**
 * Top of the provider home: date, "صباح الخير" + name, role and verification pills,
 * the availability switch, and the badge hanging from the band's top edge (it links to the profile).
 */
export function HomeHero({ profile, fallbackName }) {
  const t = useTranslations('provider.home.hero');
  const tCard = useTranslations('provider.card');
  const locale = useLocale();
  const now = useNow();

  const hour = now ? cairoHour(now) : null;
  const part = hour === null ? 'hello' : hour >= 4 && hour < 12 ? 'morning' : 'evening';
  const name = profile?.fullName || fallbackName || '';
  const model = toCardModel({
    provider: profile ?? { id: null, fullName: name, profession: null, serviceArea: [] },
  });
  const labels = badgeLabels(tCard, model, locale);
  const verified = Boolean(profile?.isApproved);
  const showSwitch = canToggleAvailability(profile);

  return (
    <section aria-labelledby="hero-title" className="pv-hero mb-6">
      <div aria-hidden="true" className="pv-hero-art" />
      {/* Phones: text | badge, then the switch across the band. From sm: the switch sits under the text. */}
      <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 ps-5 pe-3 sm:ps-8 sm:pe-6 lg:ps-10 lg:pe-12">
        <div className={cn('col-start-1 row-start-1 min-w-0 pt-6 sm:pt-9 lg:pt-11', showSwitch ? 'pb-4' : 'pb-6 sm:pb-9 lg:pb-11')}>
          <p className="pv-hero-date h-5 text-sm leading-5">
            {now ? formatDate(now, locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : null}
          </p>
          <h1 id="hero-title" className="pv-hero-title mt-3 text-balance">
            <span className="block text-xl leading-8 font-medium sm:text-[26px] sm:leading-9 lg:text-[30px] lg:leading-10">
              {t(`greeting.${part}`)}
            </span>
            {name ? (
              <span className="pv-accent block text-[26px] leading-[1.25] font-semibold sm:text-[34px] lg:text-[42px]">{name}</span>
            ) : null}
          </h1>

          <ul className="mt-5 flex flex-wrap gap-2" aria-label={t('pillsLabel')}>
            <li className="pv-hero-pill pv-hero-pill--solid">
              <Stethoscope aria-hidden="true" className="size-4" strokeWidth={1.75} />
              {labels.profession}
            </li>
            <li className="pv-hero-pill">
              {verified ? (
                <ShieldCheck aria-hidden="true" className="size-4" strokeWidth={1.75} />
              ) : (
                <Clock3 aria-hidden="true" className="size-4" strokeWidth={1.75} />
              )}
              {verified ? t('verified') : t('notVerified')}
            </li>
          </ul>
        </div>

        <div className="col-start-2 row-start-1 self-start pb-6 sm:row-span-2 sm:pb-8">
          <ProviderBadge model={model} labels={labels} variant="hero" href={PROVIDER_ROUTES.profile} priority />
        </div>

        {showSwitch ? (
          <div className="col-span-2 row-start-2 pb-5 sm:col-span-1 sm:col-start-1 sm:pb-9 lg:pb-11">
            <AvailabilitySwitch profile={profile} variant="hero" className="sm:max-w-xs" />
          </div>
        ) : null}
      </div>
    </section>
  );
}
