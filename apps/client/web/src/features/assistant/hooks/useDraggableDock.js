'use client';

import { useCallback, useLayoutEffect, useRef } from 'react';

const THRESHOLD = 6; // px: a press that moves less is still a click
const EDGE = 8; // px kept free on the left, the right and the top
const HOME_SNAP = 56; // px: dropped this close to its default corner, the mascot goes back to it
const PANEL_W = 408;
const PANEL_MIN_H = 340;
const PANEL_MAX_H = 660;
const OVERLAP = 6; // the chat slightly covers the mascot's edge, like in the default corner
const CLICK_GUARD_MS = 400;

const clamp = (value, min, max) => Math.min(Math.max(value, min), Math.max(min, max));

function readSpot(key) {
  try {
    const spot = JSON.parse(localStorage.getItem(key) || 'null');
    return spot && Number.isFinite(spot.x) && Number.isFinite(spot.y) ? { x: clamp(spot.x, 0, 1), y: clamp(spot.y, 0, 1) } : null;
  } catch {
    return null;
  }
}

function saveSpot(key, spot) {
  try {
    if (spot) localStorage.setItem(key, JSON.stringify(spot));
    else localStorage.removeItem(key);
  } catch {
    // private mode or storage full: the spot lasts for this page only
  }
}

/**
 * Lets the user drag the mascot anywhere on the screen; a short press is still a click. The spot is kept per role in
 * localStorage as a share of the free space, so it survives a resize. Everything happens on the DOM (no React state):
 * dragging never re-renders the widget or the 3D mascot.
 *
 * On the widget root it sets: data-placed (moved from the default corner), --asst-dock-x/y (its spot),
 * data-hside / data-vside (the half of the screen it is in: the teaser and the chat open toward the middle),
 * --asst-teaser-room (space for the teaser on that side) and --asst-panel-x/y/w/h (where the chat opens on wide screens).
 * `probeRef` is an empty element at the default bottom offset (it keeps the mascot above the provider tab bar).
 */
export function useDraggableDock({ rootRef, dockRef, probeRef, storageKey }) {
  const spot = useRef(null);
  const drag = useRef(null);
  const frame = useRef(0);
  const blockClickUntil = useRef(0);

  const measure = useCallback(() => {
    const root = rootRef.current;
    const dock = dockRef.current;
    if (!root || !dock) return null;
    const vw = document.documentElement.clientWidth;
    const vh = document.documentElement.clientHeight;
    const w = dock.offsetWidth;
    const h = dock.offsetHeight;
    const probeTop = probeRef.current?.getBoundingClientRect().top;
    const bottom = Number.isFinite(probeTop) && probeTop > 0 ? Math.max(EDGE, vh - probeTop) : 16;
    // --asst-side: the gap to the screen edge (20px, 8px on phones), the same the default corner uses
    const side = parseFloat(getComputedStyle(root).getPropertyValue('--asst-side')) || 20;
    return { root, vw, vh, w, h, bottom, side, xMin: EDGE, xMax: vw - w - EDGE, yMin: EDGE, yMax: vh - h - bottom };
  }, [rootRef, dockRef, probeRef]);

  /** Puts the mascot at a spot ({x, y} in 0..1 of the free space), or back in its corner (null). */
  const apply = useCallback(
    (next) => {
      const m = measure();
      if (!m) return;
      const { root } = m;
      if (!next) {
        delete root.dataset.placed;
        delete root.dataset.hside;
        delete root.dataset.vside;
        return;
      }
      const x = m.xMin + next.x * Math.max(0, m.xMax - m.xMin);
      const y = m.yMin + next.y * Math.max(0, m.yMax - m.yMin);
      const hside = x + m.w / 2 > m.vw / 2 ? 'right' : 'left';
      const vside = y + m.h / 2 > m.vh / 2 ? 'bottom' : 'top';

      // The chat opens next to the mascot, toward the middle of the screen, and always fits on it
      const gap = m.side;
      const panelW = Math.min(PANEL_W, m.vw - 2 * gap);
      const panelX = clamp(hside === 'right' ? x + m.w - panelW : x, gap, m.vw - panelW - gap);
      const maxH = Math.max(0, m.vh - 2 * gap);
      let panelH;
      let panelY;
      if (vside === 'bottom') {
        const edge = y + OVERLAP;
        panelH = Math.min(clamp(edge - gap, PANEL_MIN_H, PANEL_MAX_H), maxH);
        panelY = Math.max(gap, edge - panelH);
      } else {
        const edge = y + m.h - OVERLAP;
        panelH = Math.min(clamp(m.vh - edge - gap, PANEL_MIN_H, PANEL_MAX_H), maxH);
        panelY = Math.max(gap, Math.min(edge, m.vh - gap - panelH));
      }
      const teaserRoom = hside === 'right' ? x + 30 - EDGE : m.vw - (x + m.w - 30) - EDGE;

      root.dataset.placed = '';
      root.dataset.hside = hside;
      root.dataset.vside = vside;
      const set = (name, px) => root.style.setProperty(name, `${Math.round(px)}px`);
      set('--asst-dock-x', x);
      set('--asst-dock-y', y);
      set('--asst-teaser-room', teaserRoom);
      set('--asst-panel-x', panelX);
      set('--asst-panel-y', panelY);
      set('--asst-panel-w', panelW);
      set('--asst-panel-h', panelH);
    },
    [measure]
  );

  // The saved spot before the first paint, and again whenever the window changes size
  useLayoutEffect(() => {
    spot.current = readSpot(storageKey);
    apply(spot.current);
    const onResize = () => {
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => apply(spot.current));
    };
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      cancelAnimationFrame(frame.current);
    };
  }, [apply, storageKey]);

  /** A spot from the mascot's top-left corner in pixels. */
  const spotAt = useCallback(
    (left, top) => {
      const m = measure();
      if (!m) return null;
      const spanX = Math.max(1, m.xMax - m.xMin);
      const spanY = Math.max(1, m.yMax - m.yMin);
      return { x: clamp((left - m.xMin) / spanX, 0, 1), y: clamp((top - m.yMin) / spanY, 0, 1), m };
    },
    [measure]
  );

  const onPointerDown = useCallback(
    (event) => {
      if (event.button !== 0 || !event.isPrimary || !dockRef.current) return;
      const rect = dockRef.current.getBoundingClientRect();
      drag.current = { id: event.pointerId, sx: event.clientX, sy: event.clientY, left: rect.left, top: rect.top, moved: false };
      event.currentTarget.setPointerCapture?.(event.pointerId);
    },
    [dockRef]
  );

  const onPointerMove = useCallback(
    (event) => {
      const d = drag.current;
      if (!d || event.pointerId !== d.id) return;
      const dx = event.clientX - d.sx;
      const dy = event.clientY - d.sy;
      if (!d.moved) {
        if (Math.hypot(dx, dy) < THRESHOLD) return;
        d.moved = true;
        if (rootRef.current) rootRef.current.dataset.dragging = '';
      }
      cancelAnimationFrame(frame.current);
      frame.current = requestAnimationFrame(() => {
        const next = spotAt(d.left + dx, d.top + dy);
        if (!next) return;
        spot.current = { x: next.x, y: next.y };
        apply(spot.current);
      });
    },
    [apply, rootRef, spotAt]
  );

  const finish = useCallback(
    (event) => {
      const d = drag.current;
      if (!d || event.pointerId !== d.id) return;
      drag.current = null;
      if (event.currentTarget.hasPointerCapture?.(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      if (!d.moved) return;
      cancelAnimationFrame(frame.current);
      if (rootRef.current) delete rootRef.current.dataset.dragging;
      blockClickUntil.current = performance.now() + CLICK_GUARD_MS;

      // Where it was let go (a cancelled drag keeps the last spot)
      if (event.type === 'pointerup') {
        const last = spotAt(d.left + event.clientX - d.sx, d.top + event.clientY - d.sy);
        if (last) spot.current = { x: last.x, y: last.y };
      }
      // Dropped near its default corner: back home (the corner follows the language: right in English, left in Arabic)
      const m = measure();
      if (m && spot.current) {
        const left = m.xMin + spot.current.x * Math.max(0, m.xMax - m.xMin);
        const top = m.yMin + spot.current.y * Math.max(0, m.yMax - m.yMin);
        const homeX = rootRef.current?.dir === 'rtl' ? m.side : m.vw - m.side - m.w;
        const homeY = m.vh - m.bottom - m.h;
        if (Math.hypot(left - homeX, top - homeY) < HOME_SNAP) spot.current = null;
      }
      apply(spot.current);
      saveSpot(storageKey, spot.current);
    },
    [apply, measure, rootRef, spotAt, storageKey]
  );

  /** True once right after a drag: that click must not open or close the chat. */
  const consumeClick = useCallback(() => {
    if (performance.now() < blockClickUntil.current) {
      blockClickUntil.current = 0;
      return true;
    }
    return false;
  }, []);

  return { onPointerDown, onPointerMove, onPointerUp: finish, onPointerCancel: finish, consumeClick };
}
