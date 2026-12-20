'use client';

import { useSyncExternalStore } from 'react';

const subscribe = () => () => {};

/** true only after hydration on the client; false on the server and during hydration. */
export function useMounted() {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
}
