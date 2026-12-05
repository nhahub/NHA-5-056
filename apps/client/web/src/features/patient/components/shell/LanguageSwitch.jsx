'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { flushSync } from 'react-dom';
import { cn } from '@/lib/utils/cn';
import { useSmoothLocale } from '../../hooks/useSmoothSwitch';

/**
 * Language capsule: EN on the left, AR on the right, and a white circle that slides to the active one.
 * The capsule is always left-to-right so it moves the same way in both languages. No icon, text only.
 */
export function LanguageSwitch({ className }) {
  const tc = useTranslations('common');
  const { locale, next, switchLocale } = useSmoothLocale();
  // The knob answers the click at once: it goes to the new side right away, and the page follows. When the page's
  // language has changed, the real language takes over (so the knob can never jump back).
  const [asked, setAsked] = useState(null);
  // The page has switched (by this pill or by the other one): the answer is no longer needed. Without this a stale
  // answer came back to life when the language was switched back from the other pill, and held this knob on the wrong side.
  if (asked !== null && asked.from !== locale) setAsked(null);
  const pending = asked !== null && asked.from === locale;
  const side = pending ? asked.to : locale;

  function onClick(event) {
    if (pending) return;
    // Only the pill that was clicked gets its own live layer in the View Transition. Two pills with the same
    // view-transition-name (header + open sidebar) make the browser abort the whole transition.
    document.querySelectorAll('.pt-lang[data-vt-live]').forEach((node) => node.removeAttribute('data-vt-live'));
    event.currentTarget.setAttribute('data-vt-live', '');
    // Paint the knob's move first. While the page switch is being prepared the browser holds the screen still, so
    // starting both together would freeze the knob until the page is ready (long in dev mode).
    flushSync(() => setAsked({ from: locale, to: next }));
    window.setTimeout(switchLocale, 160);
  }

  return (
    <button
      type="button"
      dir="ltr"
      lang={next}
      data-side={side}
      onClick={onClick}
      aria-label={tc('language.switchTo')}
      className={cn('pt-lang', className)}
    >
      <span aria-hidden="true" className="pt-lang-knob" />
      <span
        aria-hidden="true"
        data-on={side === 'en'}
        className="pt-lang-label"
        style={{ left: 0 }}
      >
        EN
      </span>
      <span
        aria-hidden="true"
        data-on={side === 'ar'}
        className="pt-lang-label"
        style={{ right: 0 }}
      >
        AR
      </span>
    </button>
  );
}
