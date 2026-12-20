'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Camera, QrCode } from 'lucide-react';
import { Link } from '@/i18n/navigation';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import {
  activeVisitBookingId,
  remainingAttempts,
  retryMinutes,
  visitErrorKey,
} from '@/features/booking/lib/visit-live';
import { providerApi } from '../../api/provider-api';
import { visitRoute } from '../../constants/routes';
import { providerErrorMessage } from '../../lib/error-message';
import { isVisitToken } from './qr-reader';

const SCAN_EVERY_MS = 250;

/**
 * The provider starts the visit by scanning the patient's one-time QR code, or by typing its
 * six-digit fallback code (sent as soon as the sixth digit is typed).
 * onVerified(summary) gets the server's in-progress summary (null when the visit had already started).
 */
export function VisitStartVerification({ bookingId, onVerified, errorTranslator }) {
  const t = useTranslations('provider.visits.verification');
  const te = useTranslations('provider.visits.errors');
  const videoRef = useRef(null);
  const inputRef = useRef(null);
  const onVerifiedRef = useRef(onVerified);
  const busyRef = useRef(false);
  const lastTokenRef = useRef(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraNote, setCameraNote] = useState('');
  const [failure, setFailure] = useState(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    onVerifiedRef.current = onVerified;
  }, [onVerified]);

  const describe = useCallback((error) => {
    const key = visitErrorKey(error);
    if (!key) return { text: providerErrorMessage(error, errorTranslator) };
    if (key === 'invalid') {
      const left = remainingAttempts(error);
      return { text: left === null ? te('invalid') : te('invalidWithAttempts', { count: left }) };
    }
    if (key === 'rateLimited') {
      const minutes = retryMinutes(error);
      return { text: minutes ? te('rateLimitedFor', { minutes }) : te('rateLimited') };
    }
    if (key === 'providerBusy') return { text: te('providerBusy'), activeId: activeVisitBookingId(error) };
    return { text: te(key) };
  }, [errorTranslator, te]);

  const verify = useCallback(async (credential) => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setFailure(null);
    try {
      const result = await providerApi.verifyVisitStart(bookingId, credential);
      navigator.vibrate?.(60);
      setCameraOpen(false);
      setCode('');
      await onVerifiedRef.current?.(result?.summary ?? null);
    } catch (error) {
      if (error?.code === 'VISIT_ALREADY_STARTED') {
        setCameraOpen(false);
        await onVerifiedRef.current?.(null);
        return;
      }
      setFailure(describe(error));
      if (credential.code) {
        setCode('');
        window.setTimeout(() => inputRef.current?.focus(), 0);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [bookingId, describe]);

  useEffect(() => {
    if (!cameraOpen) return undefined;
    let cancelled = false;
    let stream = null;
    let reader = null;
    let timer = null;
    const video = videoRef.current;

    const scan = async () => {
      if (cancelled) return;
      try {
        if (!busyRef.current && video && video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA) {
          const value = await reader.read(video);
          if (!cancelled && value && value !== lastTokenRef.current) {
            lastTokenRef.current = value;
            if (isVisitToken(value)) await verify({ token: value });
            else setCameraNote(t('notVisitQr'));
          }
        }
      } catch {
        // one unreadable frame is normal; keep scanning
      }
      if (!cancelled) timer = window.setTimeout(scan, SCAN_EVERY_MS);
    };

    (async () => {
      try {
        const { createQrReader } = await import('./qr-reader');
        reader = await createQrReader();
        if (!reader) throw Object.assign(new Error('unsupported'), { name: 'Unsupported' });
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (cancelled || !video) return;
        video.srcObject = stream;
        await video.play();
        if (cancelled) return;
        setCameraReady(true);
        scan();
      } catch (error) {
        if (cancelled) return;
        setCameraNote(error?.name === 'Unsupported' ? t('scannerUnsupported') : t('cameraPermissionDenied'));
        setCameraOpen(false);
      }
    })();

    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
      reader?.close();
      stream?.getTracks().forEach((track) => track.stop());
      if (video) video.srcObject = null;
    };
  }, [cameraOpen, t, verify]);

  function openCamera() {
    setCameraNote('');
    setFailure(null);
    setCameraReady(false);
    lastTokenRef.current = null;
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setCameraNote(t('cameraUnavailable'));
      return;
    }
    setCameraOpen(true);
  }

  function changeCode(value) {
    const digits = value.replace(/\D/g, '').slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && !busyRef.current) void verify({ code: digits });
  }

  return (
    <section className={cn('space-y-4 rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border)} aria-labelledby="visit-start-verification-title">
      <div>
        <h2 id="visit-start-verification-title" className="flex items-center gap-2 text-lg font-semibold">
          <QrCode aria-hidden="true" className="size-5 text-primary" />
          {t('title')}
        </h2>
        <p className={cn('mt-1 text-sm leading-6', tokens.textSecondary)}>{t('help')}</p>
      </div>

      <div className="space-y-3">
        {!cameraOpen ? (
          <Button type="button" size="md" variant="secondary" disabled={busy} onClick={openCamera}>
            <Camera aria-hidden="true" className="size-4" />
            {t('scanQr')}
          </Button>
        ) : (
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-xl bg-black">
              <video ref={videoRef} className="aspect-video w-full object-cover" muted playsInline aria-label={t('cameraPreview')} />
              <div aria-hidden="true" className="pointer-events-none absolute inset-0 grid place-items-center">
                <div className="size-44 rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)] sm:size-52" />
              </div>
              {busy && (
                <div className="absolute inset-x-0 bottom-0 bg-black/60 p-2 text-center text-sm text-white" role="status">{t('verifying')}</div>
              )}
            </div>
            <p className={cn('text-sm', tokens.textSecondary)} role="status">
              {cameraReady ? t('alignQr') : t('startingCamera')}
            </p>
            <Button type="button" size="sm" variant="ghost" onClick={() => setCameraOpen(false)}>{t('closeScanner')}</Button>
          </div>
        )}

        <form
          className={cn('space-y-2 border-t pt-4', tokens.border)}
          onSubmit={(event) => {
            event.preventDefault();
            if (/^\d{6}$/.test(code)) void verify({ code });
          }}
        >
          <label htmlFor="visit-verification-code" className="text-sm font-medium">{t('manualCode')}</label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              ref={inputRef}
              id="visit-verification-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              maxLength={6}
              value={code}
              onChange={(event) => changeCode(event.target.value)}
              placeholder={t('codePlaceholder')}
              aria-describedby="visit-verification-help"
              invalid={Boolean(failure)}
              disabled={busy}
              className="font-mono tracking-[0.3em] sm:max-w-52"
              dir="ltr"
            />
            <Button type="submit" size="md" disabled={busy || code.length !== 6} loading={busy}>
              {t('verify')}
            </Button>
          </div>
          <p id="visit-verification-help" className={cn('text-xs', tokens.textMuted)}>{t('manualHelp')}</p>
        </form>
      </div>

      {cameraNote && <Alert tone="warning">{cameraNote}</Alert>}
      {failure && (
        <Alert tone="error">
          <span>{failure.text}</span>
          {failure.activeId && (
            <Link href={visitRoute(failure.activeId)} className="ms-1 font-semibold underline underline-offset-2">
              {te('openActiveVisit')}
            </Link>
          )}
        </Alert>
      )}
    </section>
  );
}
