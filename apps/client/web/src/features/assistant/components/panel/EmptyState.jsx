'use client';

import { ImagePlus, Mic } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Orb } from '../ui/Orb';
import s from './Panel.styles';

export function EmptyState({ role, firstName, fileKinds = [] }) {
  const t = useTranslations('assistant');
  return (
    <div className={s.empty}>
      <Orb size={64} />
      <h3 className={s.emptyTitle}>{firstName ? t('welcomeTitleNamed', { name: firstName }) : t('welcomeTitle')}</h3>
      <p className={s.emptyBody}>{t(`welcomeBody.${role}`)}</p>
      {fileKinds.length > 0 && (
        <p className={s.emptyHint}>
          {fileKinds.includes('image') && <ImagePlus aria-hidden="true" size={15} />}
          {fileKinds.includes('audio') && <Mic aria-hidden="true" size={15} />}
          <span>{t(fileKinds.includes('audio') ? 'filesHint' : 'filesHintPhotos')}</span>
        </p>
      )}
    </div>
  );
}
