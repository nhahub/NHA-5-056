'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { textLink } from '@/components/ui/Button';
import { Link } from '@/i18n/navigation';
import { setupStepRoute } from '../../../constants/routes';
import { useProviderProfile } from '../../../hooks/useProviderProfile';
import { QueryError } from '../../common/QueryError';
import { ListSkeleton } from '../../common/Skeletons';

/** Loads the profile for a step; steps after the first need the profile to exist. */
export function StepGate({ requireProfile = true, children }) {
  const t = useTranslations('provider.setup');
  const query = useProviderProfile();

  if (query.isPending) return <ListSkeleton rows={3} />;
  if (query.isError) return <QueryError error={query.error} onRetry={query.refetch} />;

  const profile = query.data?.profile ?? null;
  if (requireProfile && !profile) {
    return (
      <Alert
        tone="info"
        action={
          <Link href={setupStepRoute('profile')} className={textLink}>
            {t('needProfileCta')}
          </Link>
        }
      >
        {t('needProfile')}
      </Alert>
    );
  }
  return children(profile);
}
