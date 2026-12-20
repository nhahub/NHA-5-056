'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { useLocale } from 'next-intl';
import { ChevronLeft, ChevronRight, Heart, ImageOff, Pause, Play } from 'lucide-react';

const PHOTOS = [
  '/images/landing/ff.jpeg',
  '/images/landing/tt.webp',
  '/images/landing/rr.webp',
  '/images/landing/yy.webp',
];
const AUTOPLAY_INTERVAL = 1500;
const COUNT = PHOTOS.length;

export function WhyCareCarousel() {
  const locale = useLocale();
  const isArabic = locale.split('-')[0] === 'ar';
  const text = isArabic ? {
    gallery: 'صور الرعاية المنزلية', carousel: 'معرض صور',
    caption: 'رعاية أقرب إليك، في منزلك.', previous: 'الصورة السابقة',
    next: 'الصورة التالية', pause: 'إيقاف العرض التلقائي',
    play: 'تشغيل العرض التلقائي', photo: 'الصورة', of: 'من',
    unavailable: 'الصورة غير متاحة',
  } : {
    gallery: 'Home care photography', carousel: 'carousel',
    caption: 'Care that feels like home.', previous: 'Previous photo',
    next: 'Next photo', pause: 'Pause autoplay', play: 'Start autoplay',
    photo: 'Photo', of: 'of', unavailable: 'Image unavailable',
  };
  const format = new Intl.NumberFormat(locale);
  const rootRef = useRef(null);
  const [slide, setSlide] = useState({ active: 0, previous: null });
  const [playing, setPlaying] = useState(true);
  const [inView, setInView] = useState(false);
  const [pageVisible, setPageVisible] = useState(true);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [failed, setFailed] = useState([]);
  const [announcement, setAnnouncement] = useState('');
  const { active, previous } = slide;
  const next = (active + 1) % COUNT;
  const status = (index) => `${text.photo} ${format.format(index + 1)} ${text.of} ${format.format(COUNT)}`;

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => { if (media.matches) setPlaying(false); };
    const syncVisibility = () => setPageVisible(!document.hidden);
    syncMotion();
    syncVisibility();
    media.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncVisibility);
    let observer;
    if ('IntersectionObserver' in window && rootRef.current) {
      observer = new IntersectionObserver(([entry]) => {
        setInView(entry.isIntersecting);
      }, { threshold: 0.15 });
      observer.observe(rootRef.current);
    } else {
      setInView(true);
    }
    return () => {
      observer?.disconnect();
      media.removeEventListener('change', syncMotion);
      document.removeEventListener('visibilitychange', syncVisibility);
    };
  }, []);

  useEffect(() => {
    if (!playing || !inView || !pageVisible || hovered || focused || COUNT < 2) return;
    const timer = window.setTimeout(() => {
      setSlide(({ active: current }) => ({
        active: (current + 1) % COUNT, previous: current,
      }));
    }, AUTOPLAY_INTERVAL);
    return () => window.clearTimeout(timer);
  }, [active, playing, inView, pageVisible, hovered, focused]);

  function goTo(index) {
    const target = (index + COUNT) % COUNT;
    setPlaying(false);
    setSlide((current) => current.active === target ? current : {
      active: target, previous: current.active,
    });
    setAnnouncement(status(target));
  }

  const controlClass = 'inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-white/25 bg-brand-ink/30 text-white transition-colors hover:bg-white hover:text-brand-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white';

  return (
    <div
      ref={rootRef}
      role="group"
      aria-roledescription={text.carousel}
      aria-label={text.gallery}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      className="relative isolate min-h-[350px] flex-1 overflow-hidden rounded-[28px] bg-brand-deep sm:min-h-[430px] lg:min-h-[520px]"
    >
      {PHOTOS.map((src, index) => {
        const isActive = index === active;
        const isPrevious = index === previous;
        const isNext = index === next;
        if (!isActive && !isPrevious && !(inView && isNext)) return null;
        const layerClass = isActive
          ? 'z-[2] opacity-100 motion-safe:transition-opacity motion-safe:duration-700 motion-safe:ease-in-out'
          : isPrevious
            ? 'z-[1] opacity-100'
            : 'z-0 opacity-0';
        return (
          <div key={src} aria-hidden="true" className={`absolute inset-0 ${layerClass}`}>
            {failed.includes(index) ? (
              <div className="flex h-full items-center justify-center bg-brand-deep text-white/70">
                <ImageOff size={40} />
              </div>
            ) : (
              <Image
                src={src}
                alt=""
                fill
                sizes="(min-width: 1280px) 530px, (min-width: 1024px) 45vw, (min-width: 768px) 80vw, 92vw"
                loading={inView && (isActive || isNext) ? 'eager' : 'lazy'}
                className="object-cover object-center"
                onError={() => setFailed((current) => current.includes(index) ? current : [...current, index])}
              />
            )}
          </div>
        );
      })}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[3] bg-linear-to-t from-brand-ink/85 via-brand-ink/15 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 z-[4] flex flex-col gap-4 p-5 sm:p-7">
        <div className="flex items-center gap-2 text-white/90">
          <Heart size={16} aria-hidden="true" />
          <span className="text-xs font-medium">Tabibi Go</span>
        </div>
        <p className="m-0 max-w-[20ch] text-2xl font-semibold leading-tight text-white sm:text-3xl">{text.caption}</p>
        {failed.includes(active) && <p className="m-0 text-sm text-white">{text.unavailable}</p>}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
          <div className="flex items-center gap-0.5">
            {PHOTOS.map((src, index) => (
              <button key={src} type="button" onClick={() => goTo(index)} aria-label={status(index)} aria-current={active === index ? 'true' : undefined} className="group inline-flex h-11 w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-white">
                <span aria-hidden="true" className={`block h-1.5 rounded-full motion-safe:transition-all motion-safe:duration-300 ${active === index ? 'w-8 bg-white' : 'w-4 bg-white/50 group-hover:bg-white'}`} />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5">
            <button type="button" className={controlClass} onClick={() => goTo(active - 1)} aria-label={text.previous}><ChevronLeft aria-hidden="true" size={20} className="rtl:rotate-180" /></button>
            <button type="button" className={controlClass} onClick={() => setPlaying((current) => !current)} aria-label={playing ? text.pause : text.play}>{playing ? <Pause aria-hidden="true" size={17} /> : <Play aria-hidden="true" size={17} />}</button>
            <button type="button" className={controlClass} onClick={() => goTo(active + 1)} aria-label={text.next}><ChevronRight aria-hidden="true" size={20} className="rtl:rotate-180" /></button>
          </div>
        </div>
      </div>
      <span className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</span>
    </div>
  );
}
