'use client';

import { useSyncExternalStore } from 'react';

let cached = null;

function detect() {
  if (cached !== null) return cached;
  try {
    // Weak or data-saving devices keep the light 2D mascot: the 3D one costs a download and battery
    const connection = navigator.connection;
    if (connection?.saveData || (typeof navigator.deviceMemory === 'number' && navigator.deviceMemory <= 2)) {
      cached = false;
      return cached;
    }
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') ?? canvas.getContext('webgl');
    cached = Boolean(gl);
    gl?.getExtension('WEBGL_lose_context')?.loseContext(); // free the probe context at once
  } catch {
    cached = false;
  }
  return cached;
}

const subscribe = () => () => {};

/** null on the server, then true/false in the browser: whether to load the 3D mascot. */
export function useWebGLSupport() {
  return useSyncExternalStore(subscribe, detect, () => null);
}
