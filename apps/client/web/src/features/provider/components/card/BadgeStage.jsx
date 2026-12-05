'use client';

import { useEffect, useRef, useState } from 'react';
import { RotateCw } from 'lucide-react';
import { buttonVariants } from '@/components/ui/Button';
import { tokens } from '@/components/ui/tokens';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';
import { angleFromDrag } from '../../lib/pendulum';
import { createSwingEngine } from './swing-engine';

const DRAG_THRESHOLD = 5;
const MAX_ANGLE = { hero: 20, profile: 30, public: 26 };

/**
 * The hanging badge's motion: it drops in and swings, follows a drag and swings back when let go,
 * tilts in 3D under a mouse, and (when `flippable`) turns over to show the back.
 * All per-frame work writes CSS variables directly; React only re-renders on flip.
 * `front`, `back` and `lanyard` can be server-rendered (the public page) — this island only adds motion.
 */
export function BadgeStage({ variant = 'profile', href, flippable = false, labels, lanyard, front, back, className }) {
  const stageRef = useRef(null);
  const swingRef = useRef(null);
  const cardRef = useRef(null);
  const drag = useRef(null);
  const suppressClick = useRef(false);
  const [engine] = useState(() => createSwingEngine({ maxAngle: MAX_ANGLE[variant] ?? 26 }));
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (event) => engine.setReduced(event.matches);
    engine.attach(swingRef.current);
    engine.setReduced(query.matches);
    engine.kick(variant === 'hero' ? 9 : 12);
    query.addEventListener('change', onChange);
    return () => {
      query.removeEventListener('change', onChange);
      engine.destroy();
    };
  }, [engine, variant]);

  function setTilt(event) {
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const px = (event.clientX - rect.left) / rect.width - 0.5;
    const py = (event.clientY - rect.top) / rect.height - 0.5;
    card.style.setProperty('--pb-tilt-y', `${(px * 18).toFixed(2)}deg`);
    card.style.setProperty('--pb-tilt-x', `${(-py * 12).toFixed(2)}deg`);
    card.style.setProperty('--pb-sheen-x', `${((px + 0.5) * 100).toFixed(1)}%`);
    card.style.setProperty('--pb-sheen-y', `${((py + 0.5) * 100).toFixed(1)}%`);
  }

  function clearTilt() {
    const style = cardRef.current?.style;
    if (!style) return;
    ['--pb-tilt-x', '--pb-tilt-y', '--pb-sheen-x', '--pb-sheen-y'].forEach((name) => style.removeProperty(name));
  }

  function onPointerDown(event) {
    if (event.button !== 0) return;
    suppressClick.current = false;
    const top = swingRef.current?.getBoundingClientRect().top ?? event.clientY;
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      length: event.clientY - top,
      startAngle: engine.angle,
      lastAngle: engine.angle,
      lastTime: event.timeStamp,
      velocity: 0,
      moved: false,
    };
  }

  function onPointerMove(event) {
    const current = drag.current;
    if (current && current.id === event.pointerId) {
      const dx = event.clientX - current.x;
      if (!current.moved && Math.abs(dx) > DRAG_THRESHOLD) {
        current.moved = true;
        event.currentTarget.setPointerCapture?.(event.pointerId);
        stageRef.current?.setAttribute('data-dragging', '');
        clearTilt();
      }
      if (current.moved) {
        const angle = current.startAngle + angleFromDrag(dx, current.length);
        const dt = Math.max(8, event.timeStamp - current.lastTime) / 1000;
        current.velocity = current.velocity * 0.5 + ((angle - current.lastAngle) / dt) * 0.5;
        current.lastAngle = angle;
        current.lastTime = event.timeStamp;
        engine.hold(angle);
      }
      return;
    }
    if (event.pointerType === 'mouse') {
      setTilt(event);
      engine.nudge(-event.movementX * 0.8);
    }
  }

  function endDrag(event) {
    const current = drag.current;
    drag.current = null;
    if (!current || current.id !== event.pointerId) return;
    if (current.moved) {
      suppressClick.current = true;
      stageRef.current?.removeAttribute('data-dragging');
      engine.release(current.velocity);
    }
  }

  function onClickCapture(event) {
    if (!suppressClick.current) return;
    suppressClick.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  function toggleFlip() {
    setFlipped((value) => !value);
    engine.kick(engine.angle + 5);
  }

  const card = (
    <div ref={cardRef} className="pb-card">
      <div className="pb-face pb-face--front" inert={flipped ? true : undefined}>
        {front}
      </div>
      {back ? (
        <div className="pb-face pb-face--back" inert={!flipped ? true : undefined}>
          {back}
        </div>
      ) : null}
    </div>
  );

  let interactive;
  if (href) {
    interactive = (
      <Link href={href} draggable={false} aria-label={labels.open} className={cn('pb-hit', tokens.focusRing)}>
        {card}
      </Link>
    );
  } else if (flippable) {
    interactive = (
      <div
        role="button"
        tabIndex={0}
        aria-pressed={flipped}
        aria-label={flipped ? labels.flipBack : labels.flip}
        className={cn('pb-hit', tokens.focusRing)}
        onClick={toggleFlip}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            toggleFlip();
          }
        }}
      >
        {card}
      </div>
    );
  } else {
    interactive = card;
  }

  return (
    <div
      ref={stageRef}
      role="group"
      aria-roledescription={labels.roleDescription}
      aria-label={labels.cardLabel}
      data-flipped={flipped || undefined}
      className={cn('pb-stage', `pb-stage--${variant}`, className)}
    >
      <div className="pb-drop">
        <div
          ref={swingRef}
          className="pb-swing"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onPointerLeave={(event) => {
            if (event.pointerType === 'mouse' && !drag.current) clearTilt();
          }}
          onClickCapture={onClickCapture}
        >
          {lanyard}
          {interactive}
        </div>
      </div>

      {flippable ? (
        <button
          type="button"
          onClick={toggleFlip}
          aria-hidden="true"
          tabIndex={-1}
          className={cn(buttonVariants({ variant: 'secondary', size: 'sm' }), 'pb-flip-button')}
        >
          <RotateCw className="size-4" strokeWidth={1.75} />
          {flipped ? labels.flipBack : labels.flip}
        </button>
      ) : null}
    </div>
  );
}
