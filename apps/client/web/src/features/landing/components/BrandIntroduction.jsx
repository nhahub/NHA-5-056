'use client';

import { useEffect, useRef } from 'react';
import { ArrowDown } from 'lucide-react';

const START_SHAPES = [
  {
    shape: 'rounded-full border border-primary/20 bg-primary-soft',
    slot: 'aspect-square w-[88%] justify-self-center',
    detail: 'ring',
  },
  {
    shape: 'rounded-t-full rounded-ee-[1rem] bg-orange-400/20',
    slot: 'aspect-square w-full',
    detail: 'none',
  },
  {
    shape: 'rounded-ss-[5rem] rounded-se-[1.25rem] rounded-es-[1.25rem] rounded-ee-[5rem] bg-primary/90',
    slot: 'col-span-2 h-[132px] xl:h-[152px]',
    detail: 'waves',
  },
  {
    shape: 'rounded-b-full bg-primary-soft',
    slot: 'aspect-[1.2] w-full',
    detail: 'none',
  },
  {
    shape: 'rounded-ss-full rounded-ee-full bg-primary/80',
    slot: 'aspect-[1.2] w-full',
    detail: 'dot',
  },
];

const END_SHAPES = [
  {
    shape: 'rounded-full bg-primary/85',
    slot: 'aspect-square w-[90%] justify-self-center',
    detail: 'plus',
  },
  {
    shape: 'rounded-t-full border border-primary/15 bg-surface-secondary',
    slot: 'aspect-square w-full',
    detail: 'none',
  },
  {
    shape: 'rounded-t-[5rem] rounded-b-[1.25rem] bg-primary-soft',
    slot: 'col-span-2 h-[132px] xl:h-[152px]',
    detail: 'arch',
  },
  {
    shape: 'rounded-b-full bg-primary/20',
    slot: 'aspect-[1.2] w-full',
    detail: 'none',
  },
  {
    shape: 'rounded-full bg-orange-400/20',
    slot: 'aspect-[1.2] w-full',
    detail: 'ring',
  },
];

function ShapeDetail({ type }) {
  if (type === 'ring') {
    return (
      <span className="absolute inset-[25%] rounded-full border border-primary/30" />
    );
  }

  if (type === 'dot') {
    return (
      <span className="absolute start-[45%] top-[42%] size-3 rounded-full bg-orange-400" />
    );
  }

  if (type === 'plus') {
    return (
      <span className="absolute inset-0 grid place-items-center text-on-primary">
        <svg
          viewBox="0 0 32 32"
          className="size-[38%]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
        >
          <path d="M16 5v22M5 16h22" />

          <circle
            cx="16"
            cy="16"
            r="14"
            strokeOpacity=".28"
          />
        </svg>
      </span>
    );
  }

  if (type === 'waves') {
    return (
      <svg
        viewBox="0 0 240 150"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 size-full text-on-primary"
        fill="none"
        stroke="currentColor"
        strokeWidth="1"
        opacity=".32"
      >
        {[0, 15, 30, 45].map((offset) => (
          <path
            key={offset}
            transform={`translate(0 ${offset})`}
            d="M-15 100C45 20 88 135 155 55S245 45 270 10"
          />
        ))}
      </svg>
    );
  }

  if (type === 'arch') {
    return (
      <span className="absolute inset-x-[17%] bottom-0 top-[17%] rounded-t-full border border-b-0 border-primary/25">
        <span className="absolute inset-x-[18%] bottom-0 top-[18%] rounded-t-full border border-b-0 border-primary/20" />
      </span>
    );
  }

  return null;
}

function Shape({ item }) {
  return (
    <span
      data-repel-anchor
      className={`relative block min-w-0 ${item.slot}`}
    >
      <span
        data-repel-shape
        className={`
          absolute inset-0 block overflow-hidden
          motion-safe:transition-transform
          motion-safe:duration-[420ms]
          motion-safe:ease-[cubic-bezier(0.2,0.8,0.2,1)]
          ${item.shape}
        `}
      >
        <ShapeDetail type={item.detail} />
      </span>
    </span>
  );
}

function Mosaic({ items, className = '' }) {
  return (
    <div
      aria-hidden="true"
      className={`
        pointer-events-none hidden min-w-0
        grid-cols-2 items-center gap-3 p-4
        lg:grid xl:gap-4
        ${className}
      `}
    >
      {items.map((item, index) => (
        <Shape key={index} item={item} />
      ))}
    </div>
  );
}

/* =========================================
   Magnetic Repulsion Animation
========================================= */

function usePointerRepulsion(sectionRef) {
  useEffect(() => {
    const section = sectionRef.current;

    if (!section) return undefined;

    const motion = window.matchMedia(
      '(prefers-reduced-motion: no-preference) and (any-hover: hover) and (any-pointer: fine)'
    );

    const shapes = Array.from(
      section.querySelectorAll('[data-repel-anchor]')
    )
      .map((anchor) => ({
        anchor,
        target: anchor.querySelector('[data-repel-shape]'),
        x: 0,
        y: 0,
      }))
      .filter((item) => item.target);

    let frame = 0;
    let pointer = null;

    // Mouse interaction settings
    const radius = 175;
    const maxDistance = 26;

    function reset() {
      pointer = null;

      if (frame) {
        window.cancelAnimationFrame(frame);
      }

      frame = 0;

      shapes.forEach((item) => {
        item.x = 0;
        item.y = 0;

        item.target.style.removeProperty('transform');
      });
    }

    function update() {
      frame = 0;

      if (!pointer || !motion.matches) return;

      const sectionBounds = section.getBoundingClientRect();

      if (
        pointer.x < sectionBounds.left ||
        pointer.x > sectionBounds.right ||
        pointer.y < sectionBounds.top ||
        pointer.y > sectionBounds.bottom
      ) {
        reset();
        return;
      }

      const moves = shapes.map((item) => {
        const bounds = item.anchor.getBoundingClientRect();

        if (!bounds.width || !bounds.height) {
          return { item, x: 0, y: 0 };
        }

        const cx = bounds.left + bounds.width / 2;
        const cy = bounds.top + bounds.height / 2;

        const dx = cx - pointer.x;
        const dy = cy - pointer.y;

        const distance = Math.hypot(dx, dy);

        if (distance >= radius) {
          return { item, x: 0, y: 0 };
        }

        const force =
          maxDistance * (1 - distance / radius) ** 2;

        const fallback =
          cx < sectionBounds.left + sectionBounds.width / 2
            ? -1
            : 1;

        const nx = distance < 0.5 ? fallback : dx / distance;
        const ny = distance < 0.5 ? 0 : dy / distance;

        return {
          item,
          x: Math.round(nx * force * 10) / 10,
          y: Math.round(ny * force * 10) / 10,
        };
      });

      moves.forEach(({ item, x, y }) => {
        if (x === item.x && y === item.y) return;

        item.x = x;
        item.y = y;

        item.target.style.transform =
          x || y
            ? `translate3d(${x}px, ${y}px, 0)`
            : '';
      });
    }

    function onMove(event) {
      if (
        !motion.matches ||
        event.pointerType !== 'mouse'
      ) {
        return;
      }

      pointer = {
        x: event.clientX,
        y: event.clientY,
      };

      if (!frame) {
        frame = window.requestAnimationFrame(update);
      }
    }

    section.addEventListener('pointermove', onMove, {
      passive: true,
    });

    section.addEventListener('pointerleave', reset);
    section.addEventListener('pointercancel', reset);

    window.addEventListener('blur', reset);
    window.addEventListener('resize', reset);
    window.addEventListener('scroll', reset, {
      passive: true,
    });

    motion.addEventListener('change', reset);

    return () => {
      section.removeEventListener('pointermove', onMove);
      section.removeEventListener('pointerleave', reset);
      section.removeEventListener('pointercancel', reset);

      window.removeEventListener('blur', reset);
      window.removeEventListener('resize', reset);
      window.removeEventListener('scroll', reset);

      motion.removeEventListener('change', reset);

      reset();
    };
  }, [sectionRef]);
}

/* =========================================
   Brand Introduction
========================================= */

export function BrandIntroduction({ copy }) {
  const sectionRef = useRef(null);

  usePointerRepulsion(sectionRef);

  return (
    <section
      ref={sectionRef}
      id="top"
      aria-label={copy.ariaLabel}
      className="
        tg-intro relative isolate flex items-center
        overflow-hidden bg-background
        py-12 md:py-14 lg:min-h-[450px] lg:py-16
      "
    >
      <div
        className="
          tg-container grid w-full items-center gap-6
          lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)_minmax(0,1fr)]
          lg:gap-4 xl:gap-6
        "
      >
        {/* Start decorative shapes */}

        <Mosaic items={START_SHAPES} />

        {/* Hero content */}

        <div
          className="
            tg-intro-copy relative z-10 mx-auto
            flex w-full min-w-0 max-w-[640px]
            flex-col items-center justify-center
            gap-5 px-2 text-center
            sm:px-4 lg:px-0
          "
        >
          <span className="tg-eyebrow">
            <span aria-hidden="true" />

            {copy.eyebrow}
          </span>

          <h1 className="tg-display">
            {copy.headline}{' '}

            <em className="tg-editorial">
              {copy.emphasis}
            </em>
          </h1>

          <p className="tg-lead">
            {copy.body}
          </p>

          <a
            href="#services"
            className="
              tg-button tg-button-primary
              group mt-2 rounded-full
            "
          >
            {copy.cta}

            <ArrowDown
              aria-hidden="true"
              size={18}
              className="
                motion-safe:transition-transform
                motion-safe:duration-300
                motion-safe:group-hover:translate-y-0.5
              "
            />
          </a>
        </div>

        {/* End decorative shapes */}

        <Mosaic items={END_SHAPES} />

        {/* Mobile decorative shapes */}

        <div
          aria-hidden="true"
          className="
            pointer-events-none mx-auto grid w-full
            max-w-[290px] grid-cols-3 items-center
            gap-3 px-3 pt-2 lg:hidden
          "
        >
          <Shape
            item={{
              ...START_SHAPES[0],
              slot: 'aspect-square w-[80%] justify-self-center',
            }}
          />

          <Shape
            item={{
              ...END_SHAPES[2],
              slot: 'aspect-square w-full',
            }}
          />

          <Shape
            item={{
              ...END_SHAPES[4],
              slot: 'aspect-square w-[80%] justify-self-center',
            }}
          />
        </div>
      </div>
    </section>
  );
}