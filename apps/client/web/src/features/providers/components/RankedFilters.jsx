'use client';

import { ListFilter, Sparkles } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Switch } from '@/components/ui/Switch';
import { tokens } from '@/components/ui/tokens';
import { GOVERNORATES, governorateLabel } from '@/features/provider/constants/egypt-areas';
import { pickLocalized } from '@/features/provider/lib/catalog';
import { cn } from '@/lib/utils/cn';
import { DEFAULT_RANKED_FILTERS, EXPERIENCE_FLOORS, RANKED_SORTS, RATING_FLOORS, activeFilterCount } from '../lib/ranked-filters.mjs';

/**
 * Sort and filters for a provider list ranked for the signed-in patient. "Best match" uses the patient's care needs,
 * area and the provider's ratings; "Nearest" uses the address on the profile.
 */
export function RankedFilters({ value, onChange, providerTypes = [], hasLocation = true, idPrefix = 'ranked' }) {
  const t = useTranslations('patient.match.filters');
  const locale = useLocale();
  const set = (patch) => onChange({ ...value, ...patch });
  const count = activeFilterCount(value);

  const selects = [
    {
      key: 'sort',
      label: t('sort'),
      options: RANKED_SORTS.map((sort) => ({ value: sort, label: t(`sorts.${sort}`) })),
    },
    {
      key: 'governorate',
      label: t('governorate'),
      options: [{ value: '', label: t('anyGovernorate') }, ...GOVERNORATES.map((item) => ({ value: item.value, label: governorateLabel(item.value, locale) }))],
    },
    ...(providerTypes.length > 1
      ? [{
          key: 'providerTypeId',
          label: t('providerType'),
          options: [{ value: '', label: t('anyProviderType') }, ...providerTypes.map((type) => ({ value: String(type.id), label: pickLocalized(type.nameAr, type.nameEn, locale) }))],
        }]
      : []),
    {
      key: 'minRating',
      label: t('rating'),
      options: [{ value: '', label: t('anyRating') }, ...RATING_FLOORS.map((floor) => ({ value: floor, label: t('minRating', { value: floor }) }))],
    },
    {
      key: 'minExperience',
      label: t('experience'),
      options: [{ value: '', label: t('anyExperience') }, ...EXPERIENCE_FLOORS.map((floor) => ({ value: floor, label: t('minExperience', { count: Number(floor) }) }))],
    },
  ];

  return (
    <div className="flex flex-col gap-3">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(170px,1fr))]">
        {selects.map((select) => (
          <label key={select.key} htmlFor={`${idPrefix}-${select.key}`} className="flex min-w-0 flex-col gap-1.5">
            <span className={cn('text-xs font-medium', tokens.textSecondary)}>{select.label}</span>
            <Select
              id={`${idPrefix}-${select.key}`}
              value={value[select.key]}
              onChange={(event) => set({ [select.key]: event.target.value })}
              options={select.options}
            />
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label htmlFor={`${idPrefix}-available`} className={cn('inline-flex cursor-pointer items-center gap-2.5 text-sm', tokens.text)}>
          <Switch id={`${idPrefix}-available`} checked={value.available} onCheckedChange={(checked) => set({ available: checked })} />
          {t('available')}
        </label>
        <div className="flex flex-wrap items-center gap-3">
          {value.sort === 'nearest' && !hasLocation ? (
            <p className={cn('text-xs', tokens.textMuted)}>{t('nearestNeedsAddress')}</p>
          ) : (
            <p className={cn('inline-flex items-center gap-1.5 text-xs', tokens.textMuted)}>
              <Sparkles aria-hidden="true" className="size-3.5" strokeWidth={1.75} />
              {t('personalized')}
            </p>
          )}
          {count ? (
            <Button variant="ghost" size="sm" onClick={() => onChange({ ...DEFAULT_RANKED_FILTERS, sort: value.sort })}>
              <ListFilter aria-hidden="true" className="size-4" />
              {t('clear', { count })}
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}
