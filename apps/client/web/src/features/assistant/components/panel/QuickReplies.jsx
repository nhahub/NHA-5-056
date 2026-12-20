'use client';

import { cn } from '@/lib/utils/cn';
import s from './Panel.styles';

/** Tappable replies: each one is sent as the user's next message. */
export function QuickReplies({ items, onPick, disabled = false, align = 'center' }) {
  if (!items?.length) return null;
  return (
    <ul className={cn(s.chips, align === 'start' && s.chipsStart)}>
      {items.map((text) => (
        <li key={text}>
          <button type="button" className={s.chip} onClick={() => onPick(text)} disabled={disabled}>
            {text}
          </button>
        </li>
      ))}
    </ul>
  );
}
