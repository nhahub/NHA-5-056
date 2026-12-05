'use client';

import { CircleCheckBig, Star, Stethoscope, Wallet } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { formatMoney, formatNumber } from '../../lib/format';
import { completedCount } from '../../lib/visits';
import { StatTile } from '../common/StatTile';

export function StatsRow({ profile, requests, approvedServiceCount }) {
  const t = useTranslations('provider.home.stats');
  const locale = useLocale();
  const rating = profile?.ratingCount ? formatNumber(profile.ratingAvg, locale, { maximumFractionDigits: 1 }) : '—';

  return (
    <section aria-label={t('label')} className="grid grid-cols-2 gap-3">
      <StatTile icon={Wallet} label={t('balance')} value={formatMoney(profile?.balance ?? 0, locale)} />
      <StatTile
        icon={Star}
        label={t('rating')}
        value={rating}
        hint={t('ratingCount', { count: profile?.ratingCount ?? 0 })}
      />
      <StatTile icon={CircleCheckBig} label={t('completed')} value={formatNumber(completedCount(requests), locale)} />
      <StatTile icon={Stethoscope} label={t('services')} value={formatNumber(approvedServiceCount, locale)} />
    </section>
  );
}
