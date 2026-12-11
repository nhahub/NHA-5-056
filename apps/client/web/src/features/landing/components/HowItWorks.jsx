'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, House, Search, UserRoundCheck } from 'lucide-react';

const STEP_ICONS = [Search, UserRoundCheck, House];
const STAGGER_MS = 150;

export function HowItWorks({ copy, locale }) {
  const timelineRef = useRef(null);
  const [motionEnabled, setMotionEnabled] = useState(false);
  const [revealed, setRevealed] = useState(() => new Set());
  const items = copy.items;
  const numberFormat = new Intl.NumberFormat(locale);

  useEffect(() => {
    const timeline = timelineRef.current;
    if (!timeline) return;

    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const steps = Array.from(timeline.querySelectorAll('[data-how-step]'));
    let observer;
    let headingObserver;
    let headingAnimation;

    const configureMotion = () => {
      observer?.disconnect();
      headingObserver?.disconnect();
      headingAnimation?.cancel();

      if (preference.matches || !('IntersectionObserver' in window)) {
        setMotionEnabled(false);
        return;
      }

      setMotionEnabled(true);
      observer = new IntersectionObserver((entries) => {
        const indices = entries
          .filter((entry) => entry.isIntersecting)
          .map((entry) => {
            observer.unobserve(entry.target);
            return Number(entry.target.dataset.howStep);
          });

        if (indices.length) {
          setRevealed((previous) => new Set([...previous, ...indices]));
        }
      }, { threshold: 0.15, rootMargin: '0px 0px -5% 0px' });

      steps.forEach((step) => observer.observe(step));

      const heading = timeline.querySelector('[data-how-heading]');
      if (heading && typeof heading.animate === 'function') {
        headingObserver = new IntersectionObserver(([entry]) => {
          if (!entry.isIntersecting) return;
          headingObserver.disconnect();
          headingAnimation = heading.animate([
            { opacity: 0.55, transform: 'translateY(14px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ], { duration: 650, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }, { threshold: 0.15 });
        headingObserver.observe(heading);
      }
    };

    configureMotion();
    preference.addEventListener('change', configureMotion);
    return () => {
      observer?.disconnect();
      headingObserver?.disconnect();
      headingAnimation?.cancel();
      preference.removeEventListener('change', configureMotion);
    };
  }, [items.length]);

  return (
    <section
      id="how-it-works"
      aria-labelledby="how-it-works-title"
      className="relative isolate overflow-hidden bg-surface py-16 text-content sm:py-20 lg:py-28"
    >
      {/* A quiet, token-based accent that works with both themes. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-64 bg-[radial-gradient(ellipse_at_top,var(--primary-soft),transparent_68%)]" />

      <div ref={timelineRef} className="tg-container relative">
        <header data-how-heading className="mx-auto mb-12 max-w-2xl text-center lg:mb-16">
          <div aria-hidden="true" className="mx-auto mb-6 flex w-fit items-center gap-1.5">
            <span className="h-px w-10 bg-line-strong" />
            <span className="size-2 rounded-full bg-primary" />
            <span className="h-px w-10 bg-line-strong" />
          </div>
          <h2 id="how-it-works-title" className="m-0 text-balance text-3xl font-semibold leading-tight sm:text-4xl lg:text-5xl">
            {copy.title}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-pretty text-base leading-relaxed text-content-secondary sm:text-lg">
            {copy.description}
          </p>
        </header>

        <ol
          className="m-0 grid list-none gap-5 p-0 lg:grid-cols-[repeat(var(--how-step-count),minmax(0,1fr))] lg:gap-6"
          style={{ '--how-step-count': Math.max(1, items.length) }}
        >
          {items.map((step, index) => {
            const Icon = STEP_ICONS[index] || Check;
            const shown = !motionEnabled || revealed.has(index);
            const connected = !motionEnabled || (revealed.has(index) && revealed.has(index + 1));
            const last = index === items.length - 1;
            const number = numberFormat.format(index + 1);

            return (
              <li
                key={`${index}-${step.title}`}
                data-how-step={index}
                style={{
                  '--how-delay': `${index * STAGGER_MS}ms`,
                  '--how-line-delay': `${index * STAGGER_MS + 80}ms`,
                }}
                className="relative grid min-w-0 grid-cols-[3.5rem_minmax(0,1fr)] items-start gap-x-3 sm:gap-x-5 lg:grid-cols-1 lg:grid-rows-[3.5rem_1fr] lg:gap-y-6"
              >
                {!last && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute start-[calc(1.75rem-1px)] top-7 z-0 h-[calc(100%+1.25rem)] w-0.5 overflow-hidden rounded-full bg-line-strong lg:start-1/2 lg:top-[calc(1.75rem-1px)] lg:h-0.5 lg:w-[calc(100%+1.5rem)]"
                  >
                    <span className={`block size-full origin-top rounded-full bg-linear-to-b from-primary to-secondary transition-transform duration-700 ease-out motion-reduce:transition-none lg:bg-linear-to-r rtl:lg:bg-linear-to-l lg:ltr:origin-left lg:rtl:origin-right lg:delay-[var(--how-line-delay)] ${connected ? 'scale-100' : 'scale-y-0 lg:scale-x-0 lg:scale-y-100'}`} />
                  </div>
                )}

                <div className="relative z-10 flex h-14 items-center justify-center">
                  <span
                    aria-label={copy.stepNumber.replace('{number}', number)}
                    className={`relative flex size-14 items-center justify-center rounded-full border-2 text-base font-semibold tabular-nums ring-4 ring-background transition-[color,border-color,box-shadow,background-color] duration-500 motion-reduce:transition-none lg:delay-[var(--how-delay)] ${shown ? 'border-primary bg-primary text-on-primary shadow-sm' : 'border-line-strong bg-surface text-content-muted'}`}
                  >
                    {number}
                  </span>
                </div>

                <div className={`group relative isolate h-full min-w-0 transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transform-none motion-reduce:opacity-100 motion-reduce:transition-none lg:delay-[var(--how-delay)] ${shown ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-75'}`}>
                  <article className="relative isolate flex h-full min-w-0 flex-col overflow-hidden rounded-[1.5rem] border border-line bg-surface p-5 transition-[transform,border-color,box-shadow] duration-300 ease-out motion-reduce:transform-none motion-reduce:transition-none sm:p-7 lg:min-h-64 lg:p-8 motion-safe:[@media(hover:hover)]:hover:-translate-y-1 [@media(hover:hover)]:hover:border-primary/40 [@media(hover:hover)]:hover:shadow-md">
                    {/* Decorative orbital detail, behind the content. */}
                    <div aria-hidden="true" className="pointer-events-none absolute -end-14 -top-16 -z-10 size-40 rounded-full border border-primary/10 bg-primary-soft/40 sm:size-48">
                      <span className="absolute inset-4 rounded-full border border-primary/10" />
                      <span className="absolute inset-9 rounded-full border border-primary/10" />
                    </div>

                    <div className="mb-6 flex items-start justify-between gap-3">
                      <span className="flex size-12 shrink-0 items-center justify-center rounded-2xl bg-primary-soft text-primary sm:size-14">
                        <Icon aria-hidden="true" size={25} strokeWidth={1.7} className="transition-transform duration-300 ease-out motion-reduce:transition-none motion-safe:[@media(hover:hover)]:group-hover:scale-110" />
                      </span>
                      <span className="relative max-w-[60%] rounded-full border border-line bg-surface px-3 py-1 text-center text-xs font-medium leading-5 text-content-muted">
                        {copy.step.replace('{number}', number)}
                      </span>
                    </div>
                    <h3 className="relative m-0 text-pretty text-xl font-semibold leading-snug sm:text-2xl">{step.title}</h3>
                    <p className="relative mt-3 mb-0 text-sm leading-relaxed text-content-secondary sm:text-base">{step.description}</p>
                    <div aria-hidden="true" className="mt-auto pt-6">
                      <div className="h-px w-full bg-line" />
                      <div className="relative -mt-px h-0.5 w-10 rounded-full bg-primary transition-[width] duration-500 ease-out motion-reduce:transition-none [@media(hover:hover)]:group-hover:w-20" />
                    </div>
                  </article>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
