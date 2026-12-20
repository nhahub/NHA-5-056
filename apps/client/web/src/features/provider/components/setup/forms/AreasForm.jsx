'use client';

import { useId, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { toast } from 'sonner';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { DISTRICTS, GOVERNORATES, areaLabel, districtLabel, governorateLabel } from '../../../constants/egypt-areas';
import { useUpdateProfile } from '../../../hooks/useProviderProfile';
import { providerErrorMessage } from '../../../lib/error-message';
import { StepActions } from '../StepActions';

const FORM_ID = 'provider-areas-form';
const MAX_AREAS = 15;
const sameArea = (a, b) => a.governorate === b.governorate && a.city === b.city;

/** Step 2: where you go. Districts as chips for the launch cities; typed names elsewhere. */
export function AreasForm({ profile, onSaved, backHref, submitLabel }) {
  const t = useTranslations('provider.areasForm');
  const tp = useTranslations('provider');
  const locale = useLocale();
  const update = useUpdateProfile();
  const cityInputId = useId();
  const [areas, setAreas] = useState(profile?.serviceArea ?? []);
  const [governorate, setGovernorate] = useState(profile?.serviceArea?.[0]?.governorate ?? GOVERNORATES[0].value);
  const [customCity, setCustomCity] = useState('');
  const [error, setError] = useState(null);

  const districts = DISTRICTS[governorate];
  const full = areas.length >= MAX_AREAS;

  function toggle(area) {
    setError(null);
    setAreas((current) =>
      current.some((item) => sameArea(item, area))
        ? current.filter((item) => !sameArea(item, area))
        : current.length >= MAX_AREAS
          ? current
          : [...current, area],
    );
  }

  function addCustom() {
    const city = customCity.trim();
    if (city.length < 2) return;
    toggle({ governorate, city });
    setCustomCity('');
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (!areas.length) {
      setError(tp('validation.areasRequired'));
      return;
    }
    try {
      await update.mutateAsync({ serviceArea: areas });
      toast.success(t('saved'));
      onSaved?.();
    } catch (saveError) {
      setError(providerErrorMessage(saveError, tp));
    }
  }

  return (
    <>
      <form id={FORM_ID} noValidate onSubmit={onSubmit} className="flex flex-col gap-6">
        {error ? <Alert tone="error">{error}</Alert> : null}

        <Field id="governorate" label={t('governorate')}>
          {(a11y) => (
            <Select
              {...a11y}
              value={governorate}
              onChange={(event) => setGovernorate(event.target.value)}
              options={GOVERNORATES.map((item) => ({ value: item.value, label: governorateLabel(item.value, locale) }))}
            />
          )}
        </Field>

        {districts ? (
          <fieldset>
            <legend className={cn('mb-2 text-sm leading-5 font-medium', tokens.textSecondary)}>
              {t('districts', { governorate: governorateLabel(governorate, locale) })}
            </legend>
            <div className="flex flex-wrap gap-2">
              {districts.map((district) => {
                const area = { governorate, city: district.value };
                const selected = areas.some((item) => sameArea(item, area));
                return (
                  <button
                    key={district.value}
                    type="button"
                    aria-pressed={selected}
                    disabled={!selected && full}
                    onClick={() => toggle(area)}
                    className={cn(
                      'h-9 rounded-full border px-3.5 text-sm font-medium transition-colors disabled:opacity-50',
                      selected ? tokens.chipActive : tokens.chip,
                      tokens.focusRing,
                    )}
                  >
                    {districtLabel(district.value, locale)}
                  </button>
                );
              })}
            </div>
          </fieldset>
        ) : (
          <div>
            <label htmlFor={cityInputId} className={cn('mb-1.5 block text-sm leading-5 font-medium', tokens.textSecondary)}>
              {t('cityLabel')}
            </label>
            <div className="flex gap-2">
              <Input
                id={cityInputId}
                value={customCity}
                onChange={(event) => setCustomCity(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    addCustom();
                  }
                }}
                placeholder={t('cityPlaceholder')}
                disabled={full}
              />
              <Button variant="secondary" size="md" className="h-11 shrink-0" onClick={addCustom} disabled={full}>
                <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
                {t('add')}
              </Button>
            </div>
          </div>
        )}

        <section aria-labelledby="selected-areas" className={cn('rounded-xl border p-4', tokens.border, tokens.surfaceAlt)}>
          <h3 id="selected-areas" className={cn('text-sm leading-5 font-semibold', tokens.text)}>
            {t('selected', { count: areas.length, max: MAX_AREAS })}
          </h3>
          {areas.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">
              {areas.map((area) => (
                <li key={`${area.governorate}:${area.city}`}>
                  <span className={cn('inline-flex h-8 items-center gap-1 rounded-full border ps-3 pe-1 text-sm', tokens.surface, tokens.border, tokens.text)}>
                    {areaLabel(area, locale)}
                    <button
                      type="button"
                      onClick={() => toggle(area)}
                      aria-label={t('remove', { area: areaLabel(area, locale) })}
                      className={cn('flex size-6 items-center justify-center rounded-full', tokens.hoverFill, tokens.focusRing)}
                    >
                      <X aria-hidden="true" className="size-3.5" strokeWidth={2} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className={cn('mt-1 text-sm', tokens.textMuted)}>{t('none')}</p>
          )}
        </section>
      </form>

      <StepActions formId={FORM_ID} backHref={backHref} pending={update.isPending} submitLabel={submitLabel} />
    </>
  );
}
