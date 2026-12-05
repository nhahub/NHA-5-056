'use client';

import { createContext, useContext } from 'react';

const ProviderSessionContext = createContext(null);

/** The signed-in user ({ id, fullName, email }) read once by the server layout. */
export function ProviderSessionProvider({ user, children }) {
  return <ProviderSessionContext value={user}>{children}</ProviderSessionContext>;
}

export function useProviderSession() {
  return useContext(ProviderSessionContext);
}
