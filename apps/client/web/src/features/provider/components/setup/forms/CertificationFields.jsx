'use client';
import { useFieldArray } from 'react-hook-form';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';

export function CertificationFields({ control, register, errors }) {
  const t = useTranslations('provider.profile.registration');
  const tp = useTranslations('provider');
  const { fields, append, remove } = useFieldArray({ control, name: 'certifications' });
  return <fieldset className="space-y-3">
    <legend className={cn('font-semibold', tokens.text)}>{t('certifications')}</legend>
    {fields.map((field, index) => <div key={field.id} className={cn('grid gap-3 rounded-xl border p-4 sm:grid-cols-2', tokens.border)}>
      {['name', 'issuer'].map(key => <Field key={key} id={`cert-${index}-${key}`} label={key === 'name' ? t('certificateName') : t('issuer')} error={errors.certifications?.[index]?.[key]?.message ? tp(errors.certifications[index][key].message) : null}>
        {a11y => <Input {...a11y} {...register(`certifications.${index}.${key}`)} />}
      </Field>)}
      <Button type="button" variant="ghost" onClick={() => remove(index)}>{t('removeCertificate')}</Button>
    </div>)}
    <Button type="button" variant="secondary" onClick={() => append({ name: '', issuer: '' })}>{t('addCertificate')}</Button>
  </fieldset>;
}
