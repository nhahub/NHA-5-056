'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { cn } from '@/lib/utils/cn';

/**
 * One header for every landing section: a short eyebrow, the title, one line of context and an optional
 * "see all" link. When the section scrolls into view the text rises in and the link's arrow nudges twice,
 * so the eye finds the way to the full page. Visible from the first paint; the motion is only added on top.
 */
export function SectionHeader({ eyebrow, title, description, action, titleId, align = 'start', tone = 'default', className, children }) {
  const ref = useRef(null);
  // idle: as rendered on the server (fully visible) -> waiting: below the fold, ready to animate -> seen
  const [phase, setPhase] = useState('idle');

  useEffect(() => {
    const node = ref.current;
    if (!node || !('IntersectionObserver' in window) || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const box = node.getBoundingClientRect();
    if (box.top < window.innerHeight * 0.9) return undefined; // already on screen: no hide-then-show flash
    const frame = requestAnimationFrame(() => setPhase('waiting'));
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setPhase('seen');
      observer.disconnect();
    }, { threshold: 0.4 });
    observer.observe(node);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, []);

  return (
    <header ref={ref} data-phase={phase} className={cn('tg-sh', align === 'center' && 'tg-sh-center', tone === 'dark' && 'tg-sh-dark', className)}>
      <div className="tg-sh-text">
        {eyebrow ? (
          <span className="tg-sh-eyebrow">
            <span aria-hidden="true" className="tg-sh-line" />
            {eyebrow}
          </span>
        ) : null}
        <h2 id={titleId} className="tg-sh-title">{title}</h2>
        {description ? <p className="tg-sh-desc">{description}</p> : null}
      </div>
      {action || children ? (
        <div className="tg-sh-actions">
          {action ? (
            <Link href={action.href} className="tg-sh-link">
              <span>{action.label}</span>
              <span className="tg-sh-arrow" aria-hidden="true"><ArrowRight size={17} className="rtl:rotate-180" /></span>
            </Link>
          ) : null}
          {children}
        </div>
      ) : null}
    </header>
  );
}
