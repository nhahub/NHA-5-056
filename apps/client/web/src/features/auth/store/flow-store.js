/**
 * Auth flow data shared across steps. Non-sensitive fields (resetEmail, resendAvailableAt) survive a refresh
 * via sessionStorage. Credentials/tokens live in memory only — never in web storage.
 */
const STORAGE_KEY = 'tabibi-auth-flow';

const EMPTY = Object.freeze({
  resetEmail: null,
  resendAvailableAt: null,
  verifyEmail: null,
  verifyResendAvailableAt: null,
  verifyNeedsSend: false,
});

let state = EMPTY;
let loaded = false;
let googleCredential = null;
const listeners = new Set();

function load() {
  if (loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (raw) state = { ...EMPTY, ...JSON.parse(raw) };
  } catch {
    state = EMPTY;
  }
}

function persist() {
  try {
    window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // storage unavailable (private mode): the flow still works in memory
  }
}

function emit() {
  listeners.forEach((listener) => listener());
}

export const flowStore = {
  subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  getSnapshot() {
    load();
    return state;
  },
  getServerSnapshot() {
    return EMPTY;
  },
  update(partial) {
    load();
    state = { ...state, ...partial };
    persist();
    emit();
  },
  reset() {
    state = EMPTY;
    googleCredential = null;
    try {
      window.sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    emit();
  },
  setGoogleCredential(credential) {
    googleCredential = credential ?? null;
  },
  getGoogleCredential() {
    return googleCredential;
  },
};
