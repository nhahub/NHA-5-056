'use client';

import { createContext, createElement, useContext, useState, useSyncExternalStore } from 'react';
import { createAssistantStore } from '../lib/store';

const StoreContext = createContext(null);

/** One store per mounted widget (no module-level singleton). deps are read through getters, so they stay current. */
export function AssistantStoreProvider({ deps, children }) {
  const [store] = useState(() => createAssistantStore(deps));
  return createElement(StoreContext.Provider, { value: store }, children);
}

export function useAssistantStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useAssistantStore must be used inside <AssistantStoreProvider>');
  return store;
}

/** Select one slice; the selector must return a value that only changes when that slice changes. */
export function useAssistant(selector) {
  const store = useAssistantStore();
  return useSyncExternalStore(store.subscribe, () => selector(store.getState()), () => selector(store.getState()));
}
