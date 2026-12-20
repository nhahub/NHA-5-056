'use client';

import { Award, CircleCheck, Info, MapPin, Navigation, Star, Stethoscope } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { governorateLabel } from '@/features/provider/constants/egypt-areas';
import { pickLocalized } from '@/features/provider/lib/catalog';
import { cn } from '@/lib/utils/cn';

const LABEL_ICON = {
  best_match: Award,
  closest: Navigation,
  near_you: MapPin,
  relevant_specialty: Stethoscope,
  highly_rated: Star,
  available_for_service: CircleCheck,
};

/** The short labels on a suggested provider (only what the data behind them supports) */
export function MatchLabels({ labels, className }) {
  const t = useTranslations('patient.match.labels');
  if (!labels?.length) return null;
  return (
    <ul className={cn('flex flex-wrap gap-1.5', className)} aria-label={t('listLabel')}>
      {labels.map((label) => {
        const Icon = LABEL_ICON[label] || CircleCheck;
        const strong = label === 'best_match';
        return (
          <li
            key={label}
            className={cn(
              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium',
              strong ? cn(tokens.fillBrand, tokens.textOnBrand) : cn(tokens.fillBrandSoft, tokens.textBrand),
            )}
          >
            <Icon aria-hidden="true" className="size-3.5" strokeWidth={2} />
            {t(label)}
          </li>
        );
      })}
    </ul>
  );
}

/** One reason, in words: the backend sends a code and the values behind it */
export function useReasonText() {
  const t = useTranslations('patient.match.reasons');
  const tn = useTranslations('common.care.needs');
  const locale = useLocale();
  const join = (items) => items.join(locale === 'ar' ? '، ' : ', ');
  return (reason) => {
    switch (reason.code) {
      case 'covers_governorate':
      case 'available_in_governorate':
        return t(reason.code, { governorate: governorateLabel(reason.governorate, locale) });
      case 'specialty_fits':
      case 'matches_need':
        return t(reason.code, { needs: join((reason.needs || []).map((code) => (tn.has(code) ? tn(code) : code))) });
      case 'offers_relevant_services':
        return t(reason.code, { services: join((reason.services || []).map((service) => pickLocalized(service.nameAr, service.nameEn, locale))) });
      case 'distance':
        return t(reason.code, { km: reason.km });
      case 'experience':
        return t(reason.code, { years: reason.years });
      case 'rating':
        return t(reason.code, { avg: Number(reason.avg).toFixed(1), count: reason.count });
      case 'providers_nearby':
      case 'providers_available':
        return t(reason.code, { count: reason.count });
      default:
        return t.has(reason.code) ? t(reason.code) : null;
    }
  };
}

/** "Why we suggest this": the reasons behind a suggestion, folded by default */
export function MatchReasons({ reasons, className }) {
  const t = useTranslations('patient.match');
  const text = useReasonText();
  const lines = (reasons || []).map((reason) => text(reason)).filter(Boolean);
  if (!lines.length) return null;
  return (
    <details className={cn('group text-sm', className)}>
      <summary className={cn('inline-flex cursor-pointer list-none items-center gap-1.5 rounded-md font-medium', tokens.textBrand, tokens.focusRing)}>
        <Info aria-hidden="true" className="size-4" strokeWidth={1.75} />
        {t('why')}
      </summary>
      <ul className={cn('mt-2 space-y-1 ps-1', tokens.textSecondary)}>
        {lines.map((line) => (
          <li key={line} className="flex items-start gap-2">
            <CircleCheck aria-hidden="true" className={cn('mt-0.5 size-3.5 shrink-0', tokens.textSuccess)} strokeWidth={2} />
            <span>{line}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}
