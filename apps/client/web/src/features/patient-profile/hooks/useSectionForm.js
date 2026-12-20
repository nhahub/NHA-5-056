'use client';

import { useState } from 'react';
import { serverField } from '../lib/profile-form.mjs';

// What the server's error code means for the form (keys of patient.profile.errors)
const CODE_ERRORS = {
  PROFILE_LOCKED: 'locked',
  UNDER_MINIMUM_AGE: 'underAge',
  PHOTO_CHANGED: 'photoChanged',
  VALIDATION_ERROR: 'invalid',
};

/**
 * One section of the profile: its values (starting from the saved profile), what changed, the errors (the local
 * check first, then the server's, on the field it names) and the save. A new saved profile resets the form.
 */
export function useSectionForm({ initial, check, toBody, mutation, sourceKey }) {
  const [state, setState] = useState({ key: sourceKey, values: initial, touched: false });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState(null);
  const [savedAt, setSavedAt] = useState(null);

  // the profile changed on the server (a save, another tab): start again from it unless the patient is typing
  let current = state;
  if (state.key !== sourceKey && !state.touched) {
    current = { key: sourceKey, values: initial, touched: false };
    setState(current);
  }

  const setValue = (field, value) => {
    setState((prev) => ({ ...prev, values: { ...prev.values, [field]: value }, touched: true }));
    setErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
    setFormError(null);
    setSavedAt(null);
  };

  const dirty = JSON.stringify(current.values) !== JSON.stringify(initial);

  const reset = () => {
    setState({ key: sourceKey, values: initial, touched: false });
    setErrors({});
    setFormError(null);
  };

  const submit = (event) => {
    event?.preventDefault();
    if (mutation.isPending) return;
    const found = check ? check(current.values) : {};
    if (Object.keys(found).length) {
      setErrors(found);
      return;
    }
    mutation.mutate(toBody(current.values), {
      onSuccess: (data) => {
        setErrors({});
        setFormError(null);
        setSavedAt(Date.now());
        setState({ key: `saved-${Date.now()}`, values: current.values, touched: false });
        return data;
      },
      onError: (error) => {
        const key = CODE_ERRORS[error?.code] || (error?.status === 0 ? 'network' : 'generic');
        const field = serverField(error?.details?.field);
        if (field && field in current.values) setErrors({ [field]: key });
        else setFormError(key);
      },
    });
  };

  return { values: current.values, setValue, errors, formError, dirty, submit, reset, saving: mutation.isPending, savedAt };
}
