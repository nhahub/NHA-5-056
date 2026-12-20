'use client';

import { ArrowUp, ImagePlus, Mic, Square } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils/cn';
import { assistantApi } from '../../api/assistant-api';
import { useVoiceRecorder } from '../../hooks/useVoiceRecorder';
import { isImageFile } from '../../lib/media';
import { MAX_MESSAGE_LENGTH } from '../../lib/store';
import { AttachmentTray } from './AttachmentTray';
import { VoiceBar } from './VoiceBar';
import s from './Panel.styles';

/**
 * Text, photos (button, paste, or drop on the chat) and voice notes. Photos upload as soon as they are picked;
 * a voice note is sent on its own when the user presses send in the recording bar.
 * @param {{ kinds: string[], attachments: ReturnType<import('../../hooks/useAttachments').useAttachments> }} props
 */
export function Composer({ busy, focusSignal, kinds, attachments, onSend, onStop }) {
  const t = useTranslations('assistant');
  const [value, setValue] = useState('');
  const [sendingVoice, setSendingVoice] = useState(false);
  const [voiceUploadError, setVoiceUploadError] = useState(null);
  const input = useRef(null);
  const picker = useRef(null);
  const canPhoto = kinds.includes('image');

  const voice = useVoiceRecorder({
    onRecorded: useCallback(
      async ({ blob }) => {
        setSendingVoice(true);
        setVoiceUploadError(null);
        try {
          const file = await assistantApi.upload(blob, 'voice.wav');
          await onSend('', [file]);
        } catch (error) {
          setVoiceUploadError(error?.code === 'VOICE_TOO_LONG' ? 'tooLong' : error?.code === 'RATE_LIMITED' ? 'rateLimited' : 'failed');
        } finally {
          setSendingVoice(false);
        }
      },
      [onSend]
    ),
  });
  const canVoice = kinds.includes('audio') && voice.supported;
  const recording = voice.status !== 'idle' || sendingVoice;

  useEffect(() => {
    if (focusSignal > 0) input.current?.focus({ preventScroll: true });
  }, [focusSignal]);

  // Grows with the text up to about five lines
  useLayoutEffect(() => {
    const el = input.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 132)}px`;
  }, [value, recording]);

  const hasError = attachments.items.some((item) => item.status === 'error');
  const ready = attachments.ready;
  const canSend = !busy && !attachments.uploading && !hasError && (value.trim().length > 0 || ready.length > 0);

  const submit = () => {
    if (!canSend) return;
    onSend(value.trim(), ready);
    setValue('');
    attachments.clear();
  };

  const onKeyDown = (e) => {
    // Never take Enter while an input method (Arabic, CJK) is composing text
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      submit();
    }
  };

  const onPaste = (e) => {
    if (!canPhoto) return;
    const images = [...(e.clipboardData?.files || [])].filter(isImageFile);
    if (!images.length) return;
    e.preventDefault();
    attachments.add(images);
  };

  const startVoice = () => {
    setVoiceUploadError(null);
    voice.clearError();
    attachments.dismissNotice();
    voice.start();
  };

  const left = MAX_MESSAGE_LENGTH - value.length;
  const showMic = canVoice && !busy && !value.trim() && !attachments.items.length;
  const firstError = attachments.items.find((item) => item.status === 'error')?.error;
  const footnote =
    (voice.error && t(`voice.error.${voice.error}`)) ||
    (voiceUploadError && t(`voice.error.${voiceUploadError}`)) ||
    (attachments.notice && t(`files.notice.${attachments.notice}`, { max: 3 })) ||
    (firstError && t(`files.error.${firstError}`)) ||
    null;

  return (
    <div className={s.composer}>
      {recording ? (
        <VoiceBar
          status={voice.status}
          elapsed={voice.elapsed}
          meterRef={voice.meterRef}
          sending={sendingVoice}
          onCancel={voice.cancel}
          onFinish={voice.finish}
        />
      ) : (
        <>
          <AttachmentTray items={attachments.items} onRemove={attachments.drop} onRetry={attachments.retry} />
          <div className={s.field}>
            {canPhoto && (
              <>
                <button
                  type="button"
                  className={s.tool}
                  onClick={() => picker.current?.click()}
                  disabled={attachments.full}
                  aria-label={t('files.attach')}
                  title={t('files.attach')}
                >
                  <ImagePlus aria-hidden="true" size={20} />
                </button>
                <input
                  ref={picker}
                  type="file"
                  accept="image/*"
                  multiple
                  hidden
                  tabIndex={-1}
                  onChange={(e) => {
                    attachments.add(e.target.files);
                    e.target.value = '';
                  }}
                />
              </>
            )}
            <textarea
              ref={input}
              className={s.input}
              rows={1}
              dir="auto"
              value={value}
              maxLength={MAX_MESSAGE_LENGTH}
              placeholder={attachments.items.length ? t('files.captionPlaceholder') : t('placeholder')}
              aria-label={t('placeholder')}
              enterKeyHint="send"
              onChange={(e) => setValue(e.target.value)}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
            />
            {busy ? (
              <button type="button" className={cn(s.send, s.stop)} onClick={onStop} aria-label={t('stop')} title={t('stop')}>
                <Square aria-hidden="true" size={16} fill="currentColor" />
              </button>
            ) : showMic ? (
              <button type="button" className={cn(s.send, s.mic)} onClick={startVoice} aria-label={t('voice.record')} title={t('voice.record')}>
                <Mic aria-hidden="true" size={19} />
              </button>
            ) : (
              <button type="button" className={s.send} onClick={submit} disabled={!canSend} aria-label={t('send')} title={t('send')}>
                <ArrowUp aria-hidden="true" size={20} strokeWidth={2.4} />
              </button>
            )}
          </div>
        </>
      )}
      <p className={cn(s.footnote, footnote && s.footnoteAlert)} aria-live="polite">
        {footnote || (left <= 150 ? <span className={s.counter}>{t('charsLeft', { count: left })}</span> : t('disclaimer'))}
      </p>
    </div>
  );
}
