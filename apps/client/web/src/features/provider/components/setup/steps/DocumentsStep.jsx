'use client';

import { ArrowLeft } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { setupStepRoute } from '../../../constants/routes';
import { DocumentsPanel } from '../../documents/DocumentsPanel';
import { StepGate } from './StepGate';

/** Uploads save on their own, so this step only needs "back" and "continue". */
export function DocumentsStep() {
  const t = useTranslations('provider.actions');
  return (
    <StepGate>
      {() => (
        <>
          <DocumentsPanel />
          <div className={cn('mt-8 flex flex-col-reverse gap-3 border-t pt-5 sm:flex-row sm:items-center sm:justify-between', tokens.border)}>
            <Link href={setupStepRoute('schedule')} className={cn(buttonVariants({ variant: 'ghost', size: 'md' }), 'justify-center')}>
              {t('back')}
            </Link>
            <Link href={setupStepRoute('submit')} className={cn(buttonVariants({ variant: 'ink', size: 'md' }), 'sm:min-w-40')}>
              {t('continue')}
              <ArrowLeft aria-hidden="true" className="size-4 ltr:rotate-180" strokeWidth={2} />
            </Link>
          </div>
        </>
      )}
    </StepGate>
  );
}
