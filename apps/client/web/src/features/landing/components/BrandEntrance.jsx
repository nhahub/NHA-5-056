'use client';

import { useEffect, useRef } from 'react';
import { BrandLogo } from '@/components/layout/BrandLogo';

// Purely decorative: never delays data, intercepts clicks or changes focus.
export function BrandEntrance() {
  const overlay = useRef(null);
  const logo = useRef(null);
  useEffect(() => {
    const layer = overlay.current;
    const mark = logo.current;
    const target = document.querySelector('.tg-header .tg-brand .tg-brand-logo');
    if (!layer || !mark || !target || !mark.animate || !window.matchMedia || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    try { if (sessionStorage.getItem('tg-brand-entrance')) return; } catch { /* storage optional */ }
    layer.hidden = false;
    layer.style.display = 'grid';
    const a = mark.getBoundingClientRect();
    const b = target.getBoundingClientRect();
    if (!a.width || !b.width) { layer.style.display = 'none'; return; }
    const x = b.left + b.width / 2 - a.left - a.width / 2;
    const y = b.top + b.height / 2 - a.top - a.height / 2;
    const scale = b.width / a.width;
    const flight = mark.animate([
      { opacity: 0, transform: 'scale(.94)', offset: 0 },
      { opacity: 1, transform: 'scale(1)', offset: .28 },
      { opacity: 1, transform: 'scale(1)', offset: .43 },
      { opacity: 1, transform: `translate(${x}px, ${y}px) scale(${scale})`, offset: 1 },
    ], { duration: 1000, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'forwards' });
    // The wordmark stays visible while the curtain disappears.
    const background = layer.firstElementChild.animate([{opacity:1,offset:0},{opacity:1,offset:.35},{opacity:0}], {duration:850,fill:'forwards'});
    const hide = () => { layer.style.display = 'none'; flight.cancel(); background.cancel(); };
    const stop = () => { try { sessionStorage.setItem('tg-brand-entrance', '1'); } catch { /* optional */ } hide(); };
    flight.onfinish = stop;
    const events = ['pointerdown', 'keydown', 'scroll', 'resize'];
    events.forEach(event => window.addEventListener(event, stop, { passive: true }));
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    media.addEventListener('change', stop);
    return () => { events.forEach(event => window.removeEventListener(event, stop)); media.removeEventListener('change', stop); hide(); };
  }, []);
  return <div ref={overlay} hidden aria-hidden="true" className="pointer-events-none fixed inset-0 z-[90] place-items-center" style={{display:'none'}}>
    <div className="absolute inset-0 bg-white dark:bg-background" />
    <div ref={logo} className="relative flex items-center justify-center [--tg-logo-height:58px] sm:[--tg-logo-height:72px]"><BrandLogo decorative /></div>
  </div>;
}
