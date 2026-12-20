'use client';

import { useEffect, useRef } from 'react';
import { damp } from '../../lib/math';
import { HEAD_OUTLINE, TORSO_OUTLINE, toSvgPath } from '../../lib/outlines';
import s from './Mascot.styles';

const SCALE = 36;
const HEAD_PATH = toSvgPath(HEAD_OUTLINE, SCALE, 80, 80);
const TORSO_PATH = toSvgPath(TORSO_OUTLINE, SCALE, 80, 156);

/**
 * The flat version of the same character: shown at once while the 3D one loads, and for good on devices without
 * WebGL (or saving data). The eyes still follow the cursor.
 */
export function MascotFallback({ tracker, active, className }) {
  const headRef = useRef(null);
  const eyesRef = useRef(null);

  useEffect(() => {
    if (!active) return undefined;
    let raf = 0;
    let last = performance.now();
    const gaze = { x: 0, y: 0 };
    const cur = { x: 0, y: 0 };
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      if (!tracker.gaze(gaze)) {
        gaze.x = 0;
        gaze.y = 0;
      }
      cur.x = damp(cur.x, gaze.x, 10, dt);
      cur.y = damp(cur.y, gaze.y, 10, dt);
      if (headRef.current) headRef.current.style.transform = `translate(${(cur.x * 4).toFixed(2)}px, ${(cur.y * 2).toFixed(2)}px)`;
      if (eyesRef.current) eyesRef.current.style.transform = `translate(${(cur.x * 6).toFixed(2)}px, ${(cur.y * 4).toFixed(2)}px)`;
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [tracker, active]);

  return (
    <svg className={className} viewBox="0 0 160 190" aria-hidden="true" focusable="false">
      <ellipse className={s.svgShadow} cx="80" cy="181" rx="34" ry="5" />
      <path className={s.svgShell} d={TORSO_PATH} strokeWidth="7" strokeLinejoin="round" />
      <path className={s.svgWhite} d="M76.5 136h7v6h6v7h-6v6h-7v-6h-6v-7h6z" />
      <rect className={s.svgShell} x="29" y="148" width="12" height="28" rx="6" />
      <rect className={s.svgShell} x="119" y="148" width="12" height="28" rx="6" />
      <g ref={headRef}>
        <rect className={s.svgDeep} x="16" y="68" width="9" height="27" rx="4.5" />
        <rect className={s.svgDeep} x="135" y="68" width="9" height="27" rx="4.5" />
        <path className={s.svgShell} d={HEAD_PATH} />
        <rect className={s.svgInk} x="35" y="48" width="90" height="67" rx="20" />
        <g ref={eyesRef}>
          <circle className={s.svgWhite} cx="58" cy="80" r="9" />
          <circle className={s.svgWhite} cx="102" cy="80" r="9" />
          <path className={s.svgSmile} d="M73 93q7 6 14 0" strokeWidth="3" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  );
}
