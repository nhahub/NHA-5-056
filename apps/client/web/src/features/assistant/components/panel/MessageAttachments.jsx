'use client';

import { ImageOff, Pause, Play, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils/cn';
import { fileUrl } from '../../api/assistant-api';
import { formatDuration } from '../../lib/media';
import s from './Panel.styles';

/** The photos and voice note the user sent with a message. */
export function MessageAttachments({ items }) {
  const images = items.filter((item) => item.kind === 'image');
  const voices = items.filter((item) => item.kind === 'audio');
  return (
    <div className={s.attachments}>
      {images.length > 0 && (
        <div className={cn(s.photos, images.length > 1 && s.photosGrid)}>
          {images.map((item) => (
            <Photo key={item.id} item={item} />
          ))}
        </div>
      )}
      {voices.map((item) => (
        <VoiceNote key={item.id} item={item} />
      ))}
    </div>
  );
}

function Photo({ item }) {
  const t = useTranslations('assistant');
  const [open, setOpen] = useState(false);
  const [missing, setMissing] = useState(false);
  const ratio = item.width && item.height ? `${item.width} / ${item.height}` : undefined;
  if (missing) {
    return (
      <span className={s.photoMissing} style={{ aspectRatio: ratio }}>
        <ImageOff aria-hidden="true" size={20} />
        {t('files.missing')}
      </span>
    );
  }
  return (
    <>
      <button type="button" className={s.photo} onClick={() => setOpen(true)} aria-label={t('files.open')} style={{ aspectRatio: ratio }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- the user's private photo, served by the API to its owner only */}
        <img src={fileUrl(item.id)} alt={t('files.photo')} loading="lazy" decoding="async" draggable={false} onError={() => setMissing(true)} />
      </button>
      {open && <Lightbox src={fileUrl(item.id)} onClose={() => setOpen(false)} />}
    </>
  );
}

/** The photo full size, over everything. Escape or a click outside closes it. */
function Lightbox({ src, onClose }) {
  const t = useTranslations('assistant');
  const close = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    close.current?.focus();
    const onKey = (event) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      previous?.focus?.();
    };
  }, [onClose]);
  return createPortal(
    <div className={s.lightbox} role="dialog" aria-modal="true" aria-label={t('files.photo')} onClick={onClose}>
      {/* eslint-disable-next-line @next/next/no-img-element -- the user's private photo */}
      <img src={src} alt={t('files.photo')} onClick={(event) => event.stopPropagation()} />
      <button ref={close} type="button" className={s.lightboxClose} onClick={onClose} aria-label={t('files.close')}>
        <X aria-hidden="true" size={22} />
      </button>
    </div>,
    // Inside the widget root, so it keeps the assistant's colors (above the chat, see .asst-panel-lightbox)
    document.querySelector('.asst-widget-root') || document.body
  );
}

/** A small player: play / pause, progress, time. */
function VoiceNote({ item }) {
  const t = useTranslations('assistant');
  const audio = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [missing, setMissing] = useState(false);
  const duration = item.durationMs || 0;

  const toggle = useCallback(() => {
    const el = audio.current;
    if (!el) return;
    if (el.paused) el.play().catch(() => setMissing(true));
    else el.pause();
  }, []);

  const seek = (event) => {
    const el = audio.current;
    if (!el || !duration) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
    const fraction = Math.min(1, Math.max(0, (rtl ? rect.right - event.clientX : event.clientX - rect.left) / rect.width));
    el.currentTime = (fraction * duration) / 1000;
    setPosition(fraction * duration);
  };

  const progress = duration ? Math.min(1, position / duration) : 0;
  return (
    <div className={cn(s.voiceNote, missing && s.voiceNoteMissing)}>
      <button type="button" className={s.voicePlay} onClick={toggle} disabled={missing} aria-label={playing ? t('voice.pause') : t('voice.play')}>
        {playing ? <Pause aria-hidden="true" size={16} fill="currentColor" /> : <Play aria-hidden="true" size={16} fill="currentColor" />}
      </button>
      <span
        className={s.voiceTrack}
        onClick={seek}
        role="progressbar"
        aria-label={t('voice.note')}
        aria-valuemin={0}
        aria-valuemax={Math.round(duration / 1000)}
        aria-valuenow={Math.round(position / 1000)}
      >
        <span style={{ '--progress': progress }} />
      </span>
      <span className={s.voiceLength}>{missing ? t('files.missingShort') : formatDuration(playing || position ? position : duration)}</span>
      <audio
        ref={audio}
        src={fileUrl(item.id)}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setPosition(0);
        }}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime * 1000)}
        onError={() => setMissing(true)}
      />
    </div>
  );
}
