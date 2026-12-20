'use client';
import { useEffect, useRef, useState } from 'react';
import { LANDING_STATS, editorialCopy } from '../content/editorial';

export function LandingStats({ locale }) {
  const t = editorialCopy(locale), root = useRef(null);
  const [progress, setProgress] = useState(0);
  useEffect(() => {
    let frame = 0, started = false;
    const run = () => {
      if (started) return; started = true;
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setProgress(1); return; }
      const startTime = performance.now();
      const tick = now => { const p = Math.min(1, (now - startTime) / 1500); setProgress(1 - (1 - p) ** 3); if (p < 1) frame = requestAnimationFrame(tick); };
      frame = requestAnimationFrame(tick);
    };
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => { if (entry.isIntersecting) { run(); observer.disconnect(); } }, { threshold: .2 }) : null;
    if (observer && root.current) observer.observe(root.current); else run();
    return () => { observer?.disconnect(); cancelAnimationFrame(frame); };
  }, []);
  const nf = new Intl.NumberFormat(locale);
  return <section ref={root} aria-label={t.stats} className="border-b border-line bg-background">
    <div className="tg-container py-7 sm:py-9">
      <dl className="grid grid-cols-2 gap-y-7 md:grid-cols-4">
        {LANDING_STATS.map(stat => <div key={stat.en} className="flex min-w-0 flex-col px-4">
          <dt className="order-2 mt-1 text-xs text-content-muted sm:text-sm">{locale?.startsWith('ar') ? stat.ar : stat.en}</dt>
          <dd className="order-1 text-3xl font-normal tracking-tight tabular-nums sm:text-4xl" dir="ltr"><span className="sr-only">{nf.format(stat.value)}{stat.suffix}</span><span aria-hidden="true">{nf.format(Math.round(stat.value * progress))}{stat.suffix}</span></dd>
        </div>)}
      </dl>
      <p className="mt-4 px-4 text-[11px] text-content-muted">{t.demo}</p>
    </div>
  </section>;
}
