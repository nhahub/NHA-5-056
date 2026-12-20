'use client';

import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import s from './Panel.styles';

const RETRYABLE = new Set(['network', 'timeout', 'server', 'unknown', 'busy', 'rate_limit']);

export function ErrorBanner({ error, onRetry }) {
  const t = useTranslations('assistant');
  const known = ['network', 'timeout', 'server', 'rate_limit', 'busy', 'unavailable', 'session', 'tooLong', 'fileExpired', 'filesOff', 'unknown'];
  const kind = known.includes(error.kind) ? error.kind : 'unknown';
  return (
    <div className={s.banner} role="alert">
      <p>{kind === 'tooLong' && error.message ? error.message : t(`errors.${kind}`)}</p>
      {RETRYABLE.has(kind) && (
        <button type="button" className={s.retry} onClick={onRetry}>
          <RefreshCw aria-hidden="true" size={15} />
          {t('retry')}
        </button>
      )}
    </div>
  );
}
