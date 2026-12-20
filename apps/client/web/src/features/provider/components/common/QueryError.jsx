'use client';

import { useTranslations } from 'next-intl';
import { Alert } from '@/components/ui/Alert';
import { textLink } from '@/components/ui/Button';
import { providerErrorMessage } from '../../lib/error-message';

/** Inline error for a failed query, with a retry. */
export function QueryError({ error, onRetry, className }) {
  const t = useTranslations('provider');
  return (
    <Alert
      tone="error"
      className={className}
      action={
        onRetry ? (
          <button type="button" className={textLink} onClick={() => onRetry()}>
            {t('actions.retry')}
          </button>
        ) : null
      }
    >
      {providerErrorMessage(error, t)}
    </Alert>
  );
}
