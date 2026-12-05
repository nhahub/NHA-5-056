'use client';

import { useSyncExternalStore } from 'react';

const STEP_MS = 60_000;
let now = 0;
let timer = null;
const listeners = new Set();

function tick() {
  now = Math.floor(Date.now() / STEP_MS) * STEP_MS;
  listeners.forEach((listener) => listener());
}

function subscribe(listener) {
  listeners.add(listener);
  if (!timer) {
    tick();
    timer = setInterval(tick, STEP_MS / 2);
  }
  return () => {
    listeners.delete(listener);
    if (!listeners.size && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

function getSnapshot() {
  if (!now) now = Math.floor(Date.now() / STEP_MS) * STEP_MS;
  return now;
}

/** Current time rounded to the minute; 0 during server render (callers show neutral text then). */
export function useNow() {
  return useSyncExternalStore(subscribe, getSnapshot, () => 0);
}
