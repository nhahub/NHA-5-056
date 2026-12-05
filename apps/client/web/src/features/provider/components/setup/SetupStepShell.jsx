import { useTranslations } from 'next-intl';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { PROVIDER_ROUTES } from '../../constants/routes';
import { SETUP_STEP_KEYS } from '../../constants/setup-steps';
import { accentTags } from '../common/accent';
import { PageHeader } from '../common/PageHeader';

/** Frame for one setup step: back to the overview, "step 2 of 5", title with one accent word. */
export function SetupStepShell({ step, children }) {
  const t = useTranslations('provider.setup');
  const index = SETUP_STEP_KEYS.indexOf(step);

  return (
    <div className="mx-auto w-full max-w-[680px]">
      <PageHeader
        backHref={PROVIDER_ROUTES.setup}
        backLabel={t('backToOverview')}
        title={
          <>
            <span className={cn('mb-2 block text-sm leading-5 font-medium', tokens.textBrand)}>
              {t('stepOf', { current: index + 1, total: SETUP_STEP_KEYS.length })}
            </span>
            {t.rich(`steps.${step}.heading`, accentTags)}
          </>
        }
        subtitle={t(`steps.${step}.subtitle`)}
      />
      {children}
    </div>
  );
}
