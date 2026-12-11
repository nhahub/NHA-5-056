'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { LandingImage } from './LandingImage';
import { EDITORIAL_IMAGES, LANDING_STATS, editorialCopy } from '../content/editorial';

const AUTOPLAY_INTERVAL = 1500;
export const CAROUSEL_INTERVAL_MS = AUTOPLAY_INTERVAL;
const SLIDE_MS = 850;
const wrap = (index, length) => ((index % length) + length) % length;

export function CareCarousel({ locale }) {
  const t = editorialCopy(locale);
  const images = EDITORIAL_IMAGES.carousel;
  const count = images.length;
  const [position, setPosition] = useState(0);
  const active = wrap(position, count);
  const [direction, setDirection] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [visible, setVisible] = useState(true);
  const [inView, setInView] = useState(false);
  const [hovered, setHovered] = useState(false);
  const root = useRef(null);
  const [revision, setRevision] = useState(0);
  const busy = useRef(false);
  const reduced = useRef(false);
  const timer = useRef(null);
  const touch = useRef(null);
  const pointerInteracting = useRef(false);

  // Complete the animation, then recycle the off-screen tiles without a jump.
  const move = useCallback((delta) => {
    if (busy.current || count < 2) return;
    setRevision(v => v + 1);
    if (reduced.current) {
      setPosition(i => i + delta);
      return;
    }
    busy.current = true;
    setDirection(delta);
    timer.current = window.setTimeout(() => {
      setPosition(i => i + delta);
      setDirection(0);
      busy.current = false;
      timer.current = null;
    }, SLIDE_MS + 40);
  }, [count]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => {
      reduced.current = media.matches;
      if (media.matches) setPlaying(false);
    };
    const syncVisibility = () => setVisible(!document.hidden);
    syncMotion();
    syncVisibility();
    const observer = 'IntersectionObserver' in window && root.current ? new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.1 }) : null;
    if (observer) observer.observe(root.current); else setInView(true);
    media.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncVisibility);
    return () => {
      observer?.disconnect();
      media.removeEventListener('change', syncMotion);
      document.removeEventListener('visibilitychange', syncVisibility);
      if (timer.current !== null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
      busy.current = false;
    };
  }, []);

  useEffect(() => {
    if (!playing || !visible || !inView || hovered || count < 2) return;
    const id = window.setInterval(() => move(1), AUTOPLAY_INTERVAL);
    return () => window.clearInterval(id);
  }, [playing, visible, inView, hovered, count, revision, move]);

  function select(index) {
    if (busy.current || index === active) return;
    const next = wrap(active + 1, count);
    const prev = wrap(active - 1, count);
    if (index === next) move(1);
    else if (index === prev) move(-1);
    else { setPosition(i => i + index - active); setRevision(v => v + 1); }
  }

  // One buffer on either side gives a seamless one-tile infinite loop.
  const tiles = Array.from({ length: count + 2 }, (_, slot) => {
    const key = position + slot - 1;
    const logical = wrap(key, count);
    return { key, slot, logical, src: images[logical] };
  });

  return (
    <div ref={root} onPointerEnter={e => { if (e.pointerType === 'mouse') setHovered(true); }} onPointerLeave={() => setHovered(false)} onPointerDownCapture={() => { pointerInteracting.current = true; }} onFocusCapture={e => { if (pointerInteracting.current) { pointerInteracting.current = false; return; } if (!e.currentTarget.contains(e.relatedTarget)) setPlaying(false); }} role="region" aria-roledescription={locale?.startsWith('ar') ? 'معرض صور' : 'carousel'} aria-label={t.carousel}
      className="tg-editorial-carousel tg-refined-carousel tg-gallery-carousel relative isolate w-full overflow-hidden"
      tabIndex={0}
      onKeyDown={e => { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); move(e.key === 'ArrowRight' ? 1 : -1); } }}>
      <div className="tg-editorial-stage relative w-full overflow-hidden [touch-action:pan-y]" dir="ltr"
        onPointerDown={e => { if (e.pointerType === 'touch') touch.current = e.clientX; }}
        onPointerCancel={() => { touch.current = null; }}
        onPointerUp={e => {
          if (touch.current !== null && Math.abs(e.clientX - touch.current) > 45) move(e.clientX < touch.current ? 1 : -1);
          touch.current = null;
        }}>
        <div className={`tg-gallery-track group/gallery flex h-full w-full ${direction === 1 ? 'is-next' : direction === -1 ? 'is-prev' : ''}`}>
          {tiles.map(({ key, slot, logical, src }) => {
            const isClone = slot === 0 || slot === count + 1;
            return (
              <div key={key} className={`tg-gallery-tile group/tile tg-gallery-photo-${logical} relative h-full shrink-0 overflow-hidden`} aria-hidden={isClone ? true : undefined}>
                <LandingImage
                  src={src}
                  alt={isClone ? "" : t.alts[logical]}
                  sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
                  priority={slot === 1 && position === 0}
                  className="tg-gallery-image grayscale-0 motion-safe:transition-[filter,transform] motion-safe:duration-500 motion-safe:ease-out group-hover/gallery:grayscale group-hover/tile:grayscale-0! motion-reduce:transition-none"
                />
                {!isClone && (
                  <div
                    aria-hidden="true"
                    dir={locale?.startsWith('ar') ? 'rtl' : 'ltr'}
                    className="pointer-events-none absolute inset-x-0 bottom-0 z-[3] flex items-end bg-linear-to-t from-black/65 via-black/25 to-transparent px-4 pt-12 pb-7 opacity-0 motion-safe:transition-opacity motion-safe:duration-300 motion-safe:ease-out group-hover/tile:opacity-100 motion-reduce:transition-none sm:px-5"
                  >
                    <span className="line-clamp-2 text-start text-sm leading-snug font-medium tracking-wide text-white drop-shadow-xs sm:text-[0.95rem]">
                      {t.alts[logical]}
                    </span>
                  </div>
                )}
              </div>
            );
          })}
        </div>
        <div className="tg-gallery-fade pointer-events-none absolute inset-0" aria-hidden="true" />
        <button type="button" className="tg-carousel-edge tg-carousel-left" aria-label={t.prev} onClick={() => move(-1)}><ChevronLeft size={19} aria-hidden="true" /></button>
        <button type="button" className="tg-carousel-edge tg-carousel-right" aria-label={t.next} onClick={() => move(1)}><ChevronRight size={19} aria-hidden="true" /></button>
      </div>
      <div className="tg-gallery-controls absolute z-10 flex items-center justify-center gap-1" dir="ltr">
        {images.map((src, i) => <button key={src} type="button" className="tg-gallery-dot" aria-current={active === i ? 'true' : undefined} aria-label={`${t.slide} ${i + 1}: ${t.alts[i]}`} onClick={() => select(i)}><span /></button>)}
        <button type="button" className="tg-gallery-play" aria-label={playing ? t.pause : t.play} onClick={() => setPlaying(v => !v)}>{playing ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}</button>
      </div>
      <p className="sr-only" aria-live={playing ? 'off' : 'polite'}>{t.alts[active]}</p>
    </div>
  );
}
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
