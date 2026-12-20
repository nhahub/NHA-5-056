'use client';

import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { useWhenIdle } from '../hooks/useBrowser';

// Client-only chunk: nothing of the assistant is in the server render or competes with the page's first paint
const AssistantWidget = dynamic(() => import('./AssistantWidget'), { ssr: false });

/**
 * Mounted once in the patient and provider layouts. After the page is idle it asks the API whether the assistant is
 * on (ASSISTANT_ENABLED and an AI key) and only then loads the widget. The public pages never load any of it.
 * @param {{ role: 'patient'|'provider', firstName?: string }} props
 */
export function AssistantLauncher({ role, firstName }) {
  const idle = useWhenIdle();
  const [status, setStatus] = useState(null);

  useEffect(() => {
    if (!idle) return undefined;
    const controller = new AbortController();
    // The API client comes with the idle check too, so the page's first load carries only this launcher
    import('../api/assistant-api')
      .then(({ assistantApi }) => assistantApi.status(controller.signal))
      .then((data) => setStatus(data?.enabled === true ? { files: Array.isArray(data.files) ? data.files : [] } : null))
      .catch(() => setStatus(null));
    return () => controller.abort();
  }, [idle]);

  return status ? <AssistantWidget role={role} firstName={firstName} fileKinds={status.files} /> : null;
}
