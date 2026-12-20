'use client';

import { Plus, X } from 'lucide-react';
import { useFieldArray } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

const MAX_ITEMS = 5;

/** Optional degrees and courses: up to five rows (degree, institution, year). */
export function EducationFields({ control, register, errors }) {
  const t = useTranslations('provider.profileForm.education');
  const tp = useTranslations('provider');
  const { fields, append, remove } = useFieldArray({ control, name: 'education' });
  const message = (error) => (error?.message ? tp(error.message) : null);

  return (
    <fieldset className="flex flex-col gap-3">
      <legend className={cn('mb-1 text-sm leading-5 font-medium', tokens.textSecondary)}>
        {t('legend')} <span className={tokens.textMuted}>({t('optional')})</span>
      </legend>

      {fields.map((field, index) => {
        const rowErrors = errors?.education?.[index];
        return (
          <div key={field.id} className={cn('relative grid gap-3 rounded-xl border p-3.5 sm:grid-cols-[1fr_1fr_96px]', tokens.border)}>
            <Field id={`edu-${index}-degree`} label={t('degree')} error={message(rowErrors?.degree)}>
              {(a11y) => <Input {...a11y} invalid={Boolean(rowErrors?.degree)} {...register(`education.${index}.degree`)} />}
            </Field>
            <Field id={`edu-${index}-institution`} label={t('institution')} error={message(rowErrors?.institution)}>
              {(a11y) => <Input {...a11y} invalid={Boolean(rowErrors?.institution)} {...register(`education.${index}.institution`)} />}
            </Field>
            <Field id={`edu-${index}-year`} label={t('year')} error={message(rowErrors?.year)}>
              {(a11y) => (
                <Input
                  {...a11y}
                  inputMode="numeric"
                  maxLength={4}
                  dir="ltr"
                  invalid={Boolean(rowErrors?.year)}
                  {...register(`education.${index}.year`)}
                />
              )}
            </Field>
            <Button
              variant="ghost"
              size="icon"
              className="absolute end-1.5 top-1.5 size-8"
              aria-label={t('remove', { index: index + 1 })}
              onClick={() => remove(index)}
            >
              <X aria-hidden="true" className="size-4" strokeWidth={1.75} />
            </Button>
          </div>
        );
      })}

      {fields.length < MAX_ITEMS ? (
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => append({ degree: '', institution: '', year: '' })}
        >
          <Plus aria-hidden="true" className="size-4" strokeWidth={2} />
          {t('add')}
        </Button>
      ) : null}
    </fieldset>
  );
}
