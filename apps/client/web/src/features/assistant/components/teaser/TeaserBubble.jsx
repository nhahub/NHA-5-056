'use client';

import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils/cn';
import { usePresence } from '../../hooks/usePresence';
import s from './TeaserBubble.styles';

/** The mascot's speech bubble (a help offer). The live region stays mounted so screen readers hear new offers. */
export function TeaserBubble({ text, onOpen, onDismiss, onHoverChange }) {
  const t = useTranslations('assistant');
  const { rendered, phase } = usePresence(text, 220);
  return (
    <div className={s.region} role="status" aria-live="polite">
      {rendered !== null && (
        <div className={cn(s.wrap, phase === 'out' && s.out)} onPointerEnter={() => onHoverChange(true)} onPointerLeave={() => onHoverChange(false)}>
          <button type="button" className={s.bubble} onClick={onOpen}>
            <span dir="auto">{rendered}</span>
          </button>
          <button type="button" className={s.close} onClick={onDismiss} aria-label={t('dismissOffers')} title={t('dismissOffers')}>
            <X aria-hidden="true" size={13} strokeWidth={2.6} />
          </button>
          <svg className={s.tail} viewBox="0 0 30 26" aria-hidden="true">
            <path d="M0 0h22c0 9 3 17 8 22-12-1-22-9-30-22z" />
          </svg>
        </div>
      )}
    </div>
  );
}
