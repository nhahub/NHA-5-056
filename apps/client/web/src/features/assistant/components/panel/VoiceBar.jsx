'use client';

import { ArrowUp, LoaderCircle, Trash2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { formatDuration, MAX_VOICE_MS } from '../../lib/media';
import s from './Panel.styles';

const BARS = 18;

/** While a voice note is recorded: delete, a live level meter with the time, send. Then "sending...". */
export function VoiceBar({ status, elapsed, meterRef, sending, onCancel, onFinish }) {
  const t = useTranslations('assistant');
  const working = sending || status === 'encoding';
  return (
    <div className={s.voiceBar} role="group" aria-label={t('voice.recording')}>
      <button type="button" className={s.voiceCancel} onClick={onCancel} disabled={working} aria-label={t('voice.cancel')} title={t('voice.cancel')}>
        <Trash2 aria-hidden="true" size={18} />
      </button>
      <div className={s.voiceMeter} ref={meterRef} aria-hidden="true">
        <span className={s.voiceDot} />
        <span className={s.voiceBars}>
          {Array.from({ length: BARS }, (_, i) => (
            <span key={i} style={{ '--i': i }} />
          ))}
        </span>
      </div>
      <span className={s.voiceTime} aria-live="off" dir={working ? undefined : 'ltr'}>
        {working ? t('voice.sending') : `${formatDuration(elapsed)} / ${formatDuration(MAX_VOICE_MS)}`}
      </span>
      <button type="button" className={s.send} onClick={onFinish} disabled={working || status !== 'recording'} aria-label={t('voice.send')} title={t('voice.send')}>
        {working ? <LoaderCircle aria-hidden="true" size={18} className={s.spin} /> : <ArrowUp aria-hidden="true" size={20} strokeWidth={2.4} />}
      </button>
    </div>
  );
}
