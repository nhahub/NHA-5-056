'use client';

import { AlertCircle, RotateCw, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@/lib/utils/cn';
import s from './Panel.styles';

/** The photos waiting to be sent: preview, upload progress, and remove / try again. */
export function AttachmentTray({ items, onRemove, onRetry }) {
  const t = useTranslations('assistant');
  if (!items.length) return null;
  return (
    <ul className={s.tray} aria-label={t('files.pending')}>
      {items.map((item) => (
        <li key={item.key} className={cn(s.thumb, item.status === 'error' && s.thumbError)}>
          {/* eslint-disable-next-line @next/next/no-img-element -- a local preview (object URL), not a site image */}
          <img src={item.preview} alt={t('files.photo')} className={s.thumbImage} draggable={false} />
          {item.status === 'uploading' && (
            <span className={s.thumbProgress} role="progressbar" aria-label={t('files.uploading')} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(item.progress * 100)}>
              <span style={{ '--progress': item.progress }} />
            </span>
          )}
          {item.status === 'error' && (
            <button type="button" className={s.thumbRetry} onClick={() => onRetry(item.key)} title={t(`files.error.${item.error}`)} aria-label={`${t(`files.error.${item.error}`)} ${t('files.retry')}`}>
              {item.error === 'type' || item.error === 'tooLarge' ? <AlertCircle aria-hidden="true" size={18} /> : <RotateCw aria-hidden="true" size={18} />}
            </button>
          )}
          <button type="button" className={s.thumbRemove} onClick={() => onRemove(item.key)} aria-label={t('files.remove')} title={t('files.remove')}>
            <X aria-hidden="true" size={13} strokeWidth={2.6} />
          </button>
        </li>
      ))}
    </ul>
  );
}
