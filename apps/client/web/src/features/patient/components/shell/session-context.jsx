'use client';

import { createContext, useContext } from 'react';

const PatientSessionContext = createContext(null);

/** The signed-in user ({ id, fullName, email }) read once by the server layout. */
export function PatientSessionProvider({ user, children }) {
  return <PatientSessionContext value={user}>{children}</PatientSessionContext>;
}

export function usePatientSession() {
  return useContext(PatientSessionContext);
}
