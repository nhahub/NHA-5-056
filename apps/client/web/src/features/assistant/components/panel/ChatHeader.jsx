'use client';

import { RotateCcw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Orb } from '../ui/Orb';
import s from './Panel.styles';

export function ChatHeader({ titleId, busy, canReset, onReset, onClose }) {
  const t = useTranslations('assistant');
  return (
    <header className={s.header}>
      <Orb size={40} spinning={busy} />
      <div className={s.identity}>
        <h2 id={titleId} className={s.title}>
          {t('name')}
        </h2>
        <p className={s.status}>
          <span className={s.dot} aria-hidden="true" />
          {t('tagline')}
        </p>
      </div>
      <div className={s.headerActions}>
        <button type="button" className={s.iconButton} onClick={onReset} disabled={!canReset} aria-label={t('newChat')} title={t('newChat')}>
          <RotateCcw aria-hidden="true" size={18} />
        </button>
        <button type="button" className={s.iconButton} onClick={onClose} aria-label={t('close')} title={t('close')}>
          <X aria-hidden="true" size={20} />
        </button>
      </div>
    </header>
  );
}
