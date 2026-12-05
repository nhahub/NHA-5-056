'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { currentQueryScope, resetSessionCache } from './policy.mjs';

/** Mount workspace queries only after the cache belongs to the server-confirmed identity. */
export function SessionQueryBoundary({ scope, children }) {
  const client = useQueryClient();
  const t = useTranslations('common');
  const [readyScope, setReadyScope] = useState(() => currentQueryScope(client) === scope ? scope : null);
  useEffect(() => {
    let active = true;
    const prepare = currentQueryScope(client) === scope ? Promise.resolve() : resetSessionCache(client, scope);
    prepare.then(() => { if (active) setReadyScope(scope); });
    return () => { active = false; };
  }, [client, scope]);
  return readyScope === scope ? children : <div role="status" aria-busy="true" className="p-4">{t('loading')}</div>;
}
