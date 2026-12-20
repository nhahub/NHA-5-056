'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/features/provider/components/common/EmptyState';

export default function ProviderError({ reset }) {
  const t = useTranslations('provider');
  return (
    <EmptyState
      icon={TriangleAlert}
      title={t('errors.pageTitle')}
      description={t('errors.pageBody')}
      action={
        <Button variant="secondary" size="md" onClick={() => reset()}>
          {t('actions.retry')}
        </Button>
      }
    />
  );
}
