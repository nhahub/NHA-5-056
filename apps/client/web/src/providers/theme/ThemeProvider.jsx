'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { initializeTheme, THEME_MEDIA_QUERY, THEME_STORAGE_KEY } from './theme-runtime.mjs';

const ThemeContext = createContext(null);
const initialState = { theme: undefined, resolvedTheme: undefined, systemTheme: undefined };
const themes = ['light', 'dark', 'system'];

function withoutTransitions(update) {
  const style = document.createElement('style');
  style.textContent = '*,*::before,*::after{transition:none!important}';
  document.head.appendChild(style);
  try {
    update();
    // Flush the new colors while transitions are disabled (as in the previous provider).
    window.getComputedStyle(document.documentElement).color;
  } finally {
    setTimeout(() => style.remove(), 0);
  }
}

export function ThemeProvider({ children }) {
  const [state, setState] = useState(initialState);
  const preference = useRef(undefined);
  const apply = useCallback((value, animate = false) => {
    const update = () => {
      const next = initializeTheme(value);
      preference.current = next.theme;
      setState(next);
    };
    if (animate) withoutTransitions(update);
    else update();
  }, []);

  useEffect(() => {
    apply();
    const media = window.matchMedia(THEME_MEDIA_QUERY);
    const onSystemChange = () => apply(preference.current, preference.current === 'system');
    const onStorage = event => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) apply(event.newValue || 'system', true);
    };
    media.addEventListener('change', onSystemChange);
    window.addEventListener('storage', onStorage);
    return () => {
      media.removeEventListener('change', onSystemChange);
      window.removeEventListener('storage', onStorage);
    };
  }, [apply]);

  const setTheme = useCallback(value => {
    if (!themes.includes(value)) return;
    try { window.localStorage.setItem(THEME_STORAGE_KEY, value); } catch { /* still apply for this session */ }
    apply(value, true);
  }, [apply]);

  return <ThemeContext.Provider value={{ ...state, setTheme, themes }}>{children}</ThemeContext.Provider>;
}

export function useTheme() {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside ThemeProvider');
  return value;
}
