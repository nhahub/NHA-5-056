'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { AlertCircle, CheckCircle2, Clock3, QrCode, RefreshCw } from 'lucide-react';
import { Alert } from '@/components/ui/Alert';
import { Button } from '@/components/ui/Button';
import { Textarea } from '@/components/ui/Textarea';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { bookingApi } from '../api/booking-api';
import {
  RUNNING_VISIT,
  formatCountdown,
  formatDuration,
  retryMinutes,
  secondsBetween,
  useLiveSeconds,
  useVisitStatus,
  visitErrorKey,
} from '../lib/visit-live';

const STARTABLE_STATUSES = ['confirmed', 'upcoming', 'provider_on_the_way', 'arrived'];
// while the QR is on screen the start is picked up within ~2.5 s; during the visit, every 15 s
const WAITING_POLL_MS = 2500;
const RUNNING_POLL_MS = 15_000;
// an expired code renews itself this many times while the screen stays open, then waits for a tap
const AUTO_RENEWALS = 2;
const PATIENT_ERRORS = new Set(['network', 'rateLimited', 'payment', 'notReady']);

export function PatientVisitLifecycle({ booking, onChanged }) {
  const t = useTranslations('common.booking.visitLifecycle');
  const bookingId = booking.id || booking._id;
  const [challenge, setChallenge] = useState(null);
  const [qrResult, setQrResult] = useState({ token: '', dataUrl: '' });
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [problemReason, setProblemReason] = useState('');
  const renewalsRef = useRef(0);
  const onChangedRef = useRef(onChanged);

  useEffect(() => {
    onChangedRef.current = onChanged;
  }, [onChanged]);

  const running = booking.status === RUNNING_VISIT && !booking.visitEndedAt;
  const showingCode = Boolean(challenge) && !booking.visitStartedAt;
  const live = useVisitStatus('patient', bookingId, {
    enabled: showingCode || running,
    interval: showingCode ? WAITING_POLL_MS : RUNNING_POLL_MS,
  });
  const liveStatus = live.data?.status;
  // the provider scanned the code: hide it at once, before the full booking reloads
  const visitStarted = Boolean(booking.visitStartedAt) || (showingCode && liveStatus === RUNNING_VISIT);
  const waiting = showingCode && !visitStarted;
  // started while this screen showed the code
  const justStarted = Boolean(challenge) && visitStarted;

  // The visit started or ended on the provider's side: load the full booking.
  const watching = showingCode || running;
  useEffect(() => {
    if (!watching || !liveStatus || liveStatus === booking.status) return;
    if (liveStatus === RUNNING_VISIT) navigator.vibrate?.(60);
    void onChangedRef.current?.();
  }, [booking.status, liveStatus, watching]);

  // countdown tick, only while a code is on screen
  useEffect(() => {
    if (!waiting) return undefined;
    const tick = () => setNow(Date.now());
    tick();
    const timer = window.setInterval(tick, 1000);
    return () => window.clearInterval(timer);
  }, [waiting]);

  useEffect(() => {
    let active = true;
    if (!challenge?.token) return () => { active = false; };
    QRCode.toDataURL(challenge.token, {
      width: 240,
      margin: 1,
      color: { dark: '#06383c', light: '#ffffff' },
      errorCorrectionLevel: 'M',
    }).then((dataUrl) => {
      if (active) setQrResult({ token: challenge.token, dataUrl });
    }).catch(() => {
      if (active) setError(t('qrUnavailable'));
    });
    return () => { active = false; };
  }, [challenge, t]);

  const generateChallenge = useCallback(async ({ automatic = false } = {}) => {
    setBusy(true);
    setError('');
    if (!automatic) renewalsRef.current = 0;
    try {
      const data = await bookingApi.generateVisitStartChallenge(bookingId);
      const receivedAt = Date.now();
      // count down from this phone's own clock (ttlSeconds), not from the server's timestamp
      const ttl = Number(data.ttlSeconds);
      const expiresAtLocal = Number.isFinite(ttl) && ttl > 0 ? receivedAt + ttl * 1000 : Date.parse(data.expiresAt);
      setChallenge({ ...data, expiresAtLocal, ttlMs: Math.max(1000, expiresAtLocal - receivedAt) });
    } catch (requestError) {
      setChallenge(null);
      const key = visitErrorKey(requestError);
      if (key === 'rateLimited') {
        const minutes = retryMinutes(requestError);
        setError(minutes ? t('errors.rateLimitedFor', { minutes }) : t('errors.rateLimited'));
      } else {
        setError(key && PATIENT_ERRORS.has(key) ? t(`errors.${key}`) : t('challengeFailed'));
      }
    } finally {
      setBusy(false);
    }
  }, [bookingId, t]);

  const remainingMs = challenge ? Math.max(0, challenge.expiresAtLocal - now) : 0;
  const expired = Boolean(challenge) && remainingMs === 0;

  // renew an expired code automatically while the page is open and visible
  useEffect(() => {
    if (!expired || busy || visitStarted) return;
    if (renewalsRef.current >= AUTO_RENEWALS || document.visibilityState !== 'visible') return;
    renewalsRef.current += 1;
    void generateChallenge({ automatic: true });
  }, [busy, expired, generateChallenge, visitStarted]);

  async function reportProblem(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await bookingApi.reportVisitProblem(bookingId, problemReason.trim());
      setProblemReason('');
      await onChanged?.();
    } catch {
      setError(t('problemFailed'));
    } finally {
      setBusy(false);
    }
  }

  const qrImage = challenge && qrResult.token === challenge.token ? qrResult.dataUrl : '';
  const problemReport = booking.visitDispute;
  const completed = ['completed', 'rated'].includes(booking.status);
  const canGenerate = STARTABLE_STATUSES.includes(booking.status)
    && !(booking.paymentMethod === 'visa_simulation' && booking.paymentStatus !== 'paid_simulation');

  if (!completed && !booking.visitStartedAt && !canGenerate) return null;

  return (
    <section className={cn('space-y-4 rounded-2xl border p-4 sm:p-5', tokens.surface, tokens.border)} aria-labelledby="visit-lifecycle-title">
      <h2 id="visit-lifecycle-title" className="flex items-center gap-2 text-lg font-semibold">
        <Clock3 aria-hidden="true" className="size-5 text-primary" />
        {t('title')}
      </h2>

      {justStarted && !booking.visitEndedAt && !['completed', 'rated'].includes(booking.status) && (
        <Alert tone="success">{t('visitStartedNow')}</Alert>
      )}

      {booking.visitStartedAt && (
        <VisitClock booking={booking} live={live} running={running} t={t} />
      )}

      {canGenerate && !visitStarted && (
        <div className="space-y-3">
          <p className={cn('text-sm leading-6', tokens.textSecondary)}>{t('startHelp')}</p>
          {!challenge || expired ? (
            <>
              {challenge && !busy && <Alert tone="warning">{t('challengeExpired')}</Alert>}
              <Button type="button" size="md" disabled={busy} loading={busy} onClick={() => void generateChallenge()}>
                {challenge ? <RefreshCw aria-hidden="true" className="size-4" /> : <QrCode aria-hidden="true" className="size-4" />}
                {challenge ? t('generateNewCode') : t('generateCode')}
              </Button>
            </>
          ) : (
            <div className="grid gap-4 rounded-xl border p-4 sm:grid-cols-[auto_1fr] sm:items-center">
              {qrImage ? (
                <Image src={qrImage} alt={t('qrAlt')} width={192} height={192} unoptimized className="mx-auto size-48 rounded-lg bg-white p-2 sm:mx-0" />
              ) : (
                <div className="mx-auto grid size-48 place-items-center rounded-lg bg-white text-sm text-slate-700 sm:mx-0" role="status">{t('creatingQr')}</div>
              )}
              <div className="space-y-3 text-center sm:text-start">
                <div>
                  <p className={cn('text-sm', tokens.textSecondary)}>{t('manualCode')}</p>
                  <p className="mt-1 font-mono text-3xl font-bold tracking-[0.3em]" dir="ltr">{challenge.code}</p>
                </div>
                <div>
                  <p className={cn('text-sm tabular-nums', tokens.textSecondary)}>
                    {t('expiresIn', { seconds: formatCountdown(remainingMs / 1000) })}
                  </p>
                  <div className={cn('mt-1.5 h-1.5 overflow-hidden rounded-full', tokens.surfaceAlt)} aria-hidden="true">
                    <div
                      className="h-full rounded-full bg-primary transition-[width] duration-1000 ease-linear"
                      style={{ width: `${Math.min(100, (remainingMs / challenge.ttlMs) * 100)}%` }}
                    />
                  </div>
                </div>
                <p className={cn('text-xs', tokens.textMuted)} role="status">{t('waitingForProvider')}</p>
                <p className={cn('text-xs', tokens.textMuted)}>{t('showOnlyToProvider')}</p>
              </div>
            </div>
          )}
        </div>
      )}

      {problemReport?.status === 'open' && (
        <Alert tone="warning">{t('problemUnderReview')}</Alert>
      )}

      {completed && (
        <div className="space-y-3">
          <Alert tone="success">{t('visitCompleted')}</Alert>
          {problemReport?.status === 'resolved' && (
            <Alert tone="info">{t('problemReviewed')}</Alert>
          )}
          {problemReport?.status !== 'open' && (
            <form onSubmit={reportProblem} className={cn('space-y-2 rounded-xl border p-4', tokens.border)}>
              <label htmlFor="visit-problem" className="text-sm font-medium">{t('reportProblem')}</label>
              <Textarea id="visit-problem" required minLength={5} maxLength={1000} value={problemReason} onChange={(event) => setProblemReason(event.target.value)} placeholder={t('problemPlaceholder')} />
              <Button type="submit" variant="secondary" size="md" disabled={busy || problemReason.trim().length < 5} loading={busy}>
                <AlertCircle aria-hidden="true" className="size-4" />
                {t('sendProblem')}
              </Button>
            </form>
          )}
        </div>
      )}

      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    </section>
  );
}

/** Visit time: the server's measure, advanced with this phone's clock; the recorded duration after. */
function VisitClock({ booking, live, running, t }) {
  const [mountedAt] = useState(() => Date.now());
  const fromServer = running && typeof live.data?.elapsedSeconds === 'number';
  const base = fromServer
    ? live.data.elapsedSeconds
    : running
      ? secondsBetween(booking.visitStartedAt, null, mountedAt)
      : booking.actualVisitDurationSeconds ?? secondsBetween(booking.visitStartedAt, booking.visitEndedAt);
  const seconds = useLiveSeconds(base, fromServer ? live.dataUpdatedAt : mountedAt, running);
  return (
    <div className={cn('rounded-xl p-4', tokens.surfaceAlt)}>
      <p className="flex items-center gap-2 text-sm font-medium">
        {running
          ? <span aria-hidden="true" className="inline-block size-2.5 animate-pulse rounded-full bg-emerald-500" />
          : <CheckCircle2 aria-hidden="true" className="size-4 text-emerald-600" />}
        {running ? t('visitInProgress') : t('visitEnded')}
      </p>
      <p className="mt-1 font-mono text-2xl font-semibold tabular-nums" dir="ltr">{formatDuration(seconds)}</p>
      <p className={cn('mt-1 text-xs', tokens.textMuted)}>
        {running ? t('liveDuration') : t('durationRecorded')}
      </p>
    </div>
  );
}
