'use client';

import { useTranslations } from 'next-intl';
import { Button, buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';

/** Footer of a setup form: back link + the primary submit (outside the form via `form=`). */
export function StepActions({ formId, backHref, submitLabel, pending, disabled }) {
  const t = useTranslations('provider.actions');
  return (
    <div className={cn('mt-8 flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between', tokens.border)}>
      {backHref ? (
        <Link href={backHref} className={cn(buttonVariants({ variant: 'ghost', size: 'md' }), 'justify-center')}>
          {t('back')}
        </Link>
      ) : (
        <span />
      )}
      <Button type="submit" form={formId} variant="ink" size="md" loading={pending} disabled={disabled} className="sm:min-w-40">
        {submitLabel ?? t('saveContinue')}
      </Button>
    </div>
  );
}
