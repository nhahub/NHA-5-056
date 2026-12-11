'use client';

import { useEffect, useRef } from 'react';
import Image from 'next/image';

const FLATTEN_DISTANCE_PX = 280;

export function CurvedPageHero({
  copy,
  image,
  position = 'object-center',
}) {
  const heroRef = useRef(null);

  useEffect(() => {
    const el = heroRef.current;
    if (!el) return undefined;

    const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frameId = 0;

    const applyWave = () => {
      frameId = 0;

      if (reducedMotionQuery.matches) {
        el.style.setProperty('--wave-scale', '0');
        return;
      }

      const progress = Math.min(Math.max(window.scrollY / FLATTEN_DISTANCE_PX, 0), 1);
      const eased = progress * progress * (3 - 2 * progress);
      const waveScale = 1 - eased;

      el.style.setProperty('--wave-scale', waveScale.toFixed(4));
    };

    const handleScroll = () => {
      if (frameId) return;
      frameId = window.requestAnimationFrame(applyWave);
    };

    const handleMotionChange = () => {
      if (frameId) {
        window.cancelAnimationFrame(frameId);
        frameId = 0;
      }
      applyWave();
    };

    applyWave();
    window.addEventListener('scroll', handleScroll, { passive: true });
    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', handleMotionChange);
    } else if (typeof reducedMotionQuery.addListener === 'function') {
      reducedMotionQuery.addListener(handleMotionChange);
    }

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (typeof reducedMotionQuery.removeEventListener === 'function') {
        reducedMotionQuery.removeEventListener('change', handleMotionChange);
      } else if (typeof reducedMotionQuery.removeListener === 'function') {
        reducedMotionQuery.removeListener(handleMotionChange);
      }
      if (frameId) window.cancelAnimationFrame(frameId);
    };
  }, []);

  return (
    <section
      ref={heroRef}
      style={{ '--wave-scale': 1 }}
      className="relative flex min-h-[420px] w-full items-end overflow-hidden bg-brand-deep text-white motion-reduce:[--wave-scale:0] sm:min-h-[500px] lg:min-h-[580px]"
    >
      {/* Straight-edged background image with direction-aware contrast scrims */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden bg-brand-deep"
      >
        <Image
          src={image}
          alt=""
          fill
          priority
          sizes="100vw"
          className={`object-cover ${position}`}
        />
        <div className="absolute inset-0 bg-brand-ink/35 dark:bg-brand-ink/45" />
        <div className="absolute inset-0 bg-linear-to-b from-brand-ink/30 via-brand-ink/20 to-brand-ink/70" />
        <div className="absolute inset-0 bg-linear-to-r from-brand-ink/90 via-brand-ink/65 to-brand-ink/35 rtl:bg-linear-to-l" />
      </div>

      {/* Hero copy kept above the bottom wave in all viewports */}
      <div className="tg-container relative z-10 w-full pt-24 pb-16 sm:pt-28 sm:pb-24 lg:pt-32 lg:pb-36">
        {copy.kicker ? (
          <span className="inline-flex items-center gap-2 text-sm font-semibold text-brand-teal-light">
            <span className="size-2 rounded-full bg-current" aria-hidden="true" />
            {copy.kicker}
          </span>
        ) : null}
        <h1 className="mt-4 max-w-[16ch] text-4xl leading-tight font-semibold tracking-tight !text-white sm:text-5xl lg:text-6xl [text-wrap:balance]">
          {copy.title}
        </h1>
        {copy.description ? (
          <p className="mt-5 max-w-xl text-base leading-relaxed !text-white/95 sm:text-lg">
            {copy.description}
          </p>
        ) : null}
      </div>

      {/* Scroll-flattening bottom wave blended seamlessly into the following bg-surface section */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 z-[5] origin-bottom text-surface will-change-transform"
        style={{ transform: 'scaleY(var(--wave-scale, 1))' }}
      >
        <svg
          viewBox="0 0 1440 150"
          preserveAspectRatio="none"
          className="block h-[45px] w-full sm:h-[70px] lg:h-[110px] rtl:scale-x-[-1]"
          focusable="false"
        >
          <path
            fill="currentColor"
            d="M0 65C240 135 540 125 720 60S900 -5 1080 60C1260 125 1360 105 1440 70V150H0Z"
          />
        </svg>
      </div>
    </section>
  );
}

