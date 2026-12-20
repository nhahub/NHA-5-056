'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocale, useTranslations } from 'next-intl';
import QRCode from 'qrcode';
import { Camera, CheckCircle2, Smartphone, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { Link } from '@/i18n/navigation';
import { CaptureAssistance } from './CaptureAssistance';
import { PatientCameraCapturePage } from '../pages/PatientCameraCapturePage';
import { patientCameraAvailability } from '../lib/camera-availability.mjs';
import { createCapture, captureStatus, cancelCapture } from '../api/capture';

export function SecureSelfieField({ value, onChange, onCaptureActive, role = 'patient' }) {
  const t = useTranslations(role === 'provider' ? 'provider.identityCapture' : 'patient.verification.capture');
  const pt = useTranslations('patient.verification.capture');
  const locale = useLocale();
  const [session, setSession] = useState(null);
  const [busy, setBusy] = useState(false);
  const [cancelRequested, setCancelRequested] = useState(false);
  const [problem, setProblem] = useState('');
  const [sameDevice, setSameDevice] = useState(false);
  const [cameraAvailable, setCameraAvailable] = useState(false);
  const [secure, setSecure] = useState(false);
  const [qrAvailable, setQrAvailable] = useState(false);
  const [checked, setChecked] = useState(false);
  const working = useRef(false);
  const onChangeRef = useRef(onChange);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  useEffect(() => {
    const available=Boolean(navigator.mediaDevices?.getUserMedia);
    setCameraAvailable(available);
    const patientOptions = patientCameraAvailability({ secureContext: window.isSecureContext, mediaAvailable: available, protocol: window.location.protocol, hostname: window.location.hostname });
    setSameDevice(role === 'patient' ? patientOptions.sameDevice : available && window.matchMedia('(pointer: coarse)').matches);
    setQrAvailable(role === 'patient' ? patientOptions.qr : window.location.protocol === 'https:');
    setSecure(role === 'patient' ? window.isSecureContext : window.location.protocol === 'https:');
    setChecked(true);
  }, [role]);
  useEffect(() => {
    onCaptureActive?.(Boolean(session || busy));
    return () => onCaptureActive?.(false);
  }, [session, busy, onCaptureActive]);
  const receive = useCallback((result) => {
    if (!result?.documentId) return;
    onChangeRef.current({ documentId: result.documentId, fileName: 'selfie.jpg', mimeType: 'image/jpeg' });
    setSession(null); setCancelRequested(false); setProblem('');
  }, []);
  useEffect(() => {
    if (!session) return;
    const abort = new AbortController();
    let timer;
    async function poll() {
      if (abort.signal.aborted) return;
      try {
        const result = await captureStatus(session.captureId, abort.signal, role);
        if (abort.signal.aborted) return;
        if (result.state === 'completed') {
          receive(result); return;
        }
        if (result.state !== 'open') { setSession(null); setProblem('expired'); return; }
        setProblem('');
      } catch (_) { if (!abort.signal.aborted) setProblem('connection'); }
      if (abort.signal.aborted) return;
      // Allow a brief reconnect window to receive a completed receipt.
      // The backend still rejects any upload after the original five-minute QR deadline.
      if (Date.now() > Date.parse(session.expiresAt) + 60000) { setSession(null); setProblem('expired'); return; }
      timer = setTimeout(poll, 3000);
    }
    timer = setTimeout(poll, 1000);
    return () => { abort.abort(); clearTimeout(timer); };
  }, [session, role, receive]);
  async function start(direct = false) {
    if (working.current || session || (direct ? !secure || !cameraAvailable : !qrAvailable)) return;
    working.current = true; setBusy(true); setCancelRequested(false); setProblem('');
    try {
      const issued = await createCapture(role);
      if (direct && role === 'patient') {
        setSession({ captureId: issued.captureId, expiresAt: issued.expiresAt, credentials: { captureId: issued.captureId, secret: issued.secret }, mode: 'direct' });
        return;
      }
      // Fragment is not sent in HTTP requests. No persistent browser storage for the secret.
      const path = `${locale === 'en' ? '/en' : ''}${role === 'provider' ? '/provider/setup/identity-camera' : '/patient/verification/camera'}`;
      const url = new URL(path, window.location.origin);
      url.hash = `${issued.captureId}.${issued.secret}`;
      if (direct) { window.location.assign(url.toString()); return; }
      const qr = await QRCode.toDataURL(url.toString(), { width: 280, margin: 2, errorCorrectionLevel: 'M' });
      setSession({ captureId: issued.captureId, expiresAt: issued.expiresAt, qr });
    } catch (error) { setProblem(error?.status === 429 ? 'rate' : 'connection'); }
    finally { working.current = false; setBusy(false); }
  }
  async function cancel() {
    if (working.current || !session) return;
    working.current = true; setBusy(true);
    // Unmount the local camera immediately, even if the cancel API is offline.
    if (session.mode === 'direct') setCancelRequested(true);
    try {
      const result = await cancelCapture(session.captureId, role);
      // A mobile upload can win the race against cancellation. Do not discard its receipt.
      if (result?.state === 'completed' && result.documentId) {
        onChangeRef.current({ documentId: result.documentId, fileName: 'selfie.jpg', mimeType: 'image/jpeg' });
      }
      setSession(null); setCancelRequested(false); setProblem('');
    }
    catch (_) { setProblem('connection'); }
    finally { working.current = false; setBusy(false); }
  }
  return <section className={cn('space-y-4 rounded-2xl border p-5', tokens.border, tokens.surface)}>
    <div className="flex items-start gap-3"><Smartphone className={cn('size-6 shrink-0', tokens.textBrand)} aria-hidden="true"/><div><h3 className="font-semibold">{t('title')}</h3><p className={cn('mt-1 text-sm leading-6', tokens.textSecondary)}>{t('intro')}</p></div></div>
    {value && <div className={cn('flex items-center gap-2 rounded-xl p-3', tokens.fillSuccessSoft, tokens.textSuccess)}><CheckCircle2 className="size-5"/>{t('received')}</div>}
    {checked && !secure && <Alert tone="error">{role === 'patient' ? pt('secureDeviceRequired') : t('https')}</Alert>}
    {role === 'patient' && checked && !qrAvailable && <p className={cn('rounded-xl border p-3 text-xs', tokens.border, tokens.textSecondary)}>{pt('qrUnavailable')}</p>}
    {role === 'patient' && checked && secure && !cameraAvailable && <Alert tone="error">{pt('deviceUnavailable')}</Alert>}
    {session?.mode === 'direct' ? <div className="space-y-3">
      {cancelRequested ? <p role="status" className={cn('text-sm', tokens.textSecondary)}>{pt('cameraStopped')}</p> : <PatientCameraCapturePage role="patient" embedded sessionCredentials={session.credentials} onComplete={receive} />}
      <Button type="button" variant="ghost" onClick={cancel} disabled={busy}>{t('cancel')}</Button>
    </div> : session ? <div className="space-y-3 text-center" aria-live="polite">
      {/* QR generated locally; no external QR service receives the token. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={session.qr} alt={t('qrAlt')} className="mx-auto size-56 rounded-xl bg-white p-2" />
      <p className="text-sm font-semibold">{t('scan')}</p><p className={cn('text-xs', tokens.textMuted)}>{t('waiting')}</p>
      <Button type="button" variant="ghost" onClick={cancel} disabled={busy}>{t('cancel')}</Button>
    </div> : role === 'patient' ? <div className="grid gap-3 sm:grid-cols-2">
      <div className={cn('flex flex-col gap-3 rounded-xl border p-4', tokens.border, tokens.surfaceAlt)}>
        <Camera aria-hidden="true" className={cn('size-6', tokens.textBrand)} />
        <p className="text-sm font-semibold">{pt('deviceTitle')}</p>
        <p className={cn('flex-1 text-xs leading-5', tokens.textSecondary)}>{pt('deviceHint')}</p>
        <Button type="button" size="md" onClick={() => start(true)} disabled={!sameDevice || busy}>{pt(value ? 'retakeDevice' : 'useCamera')}</Button>
      </div>
      <div className={cn('flex flex-col gap-3 rounded-xl border p-4', tokens.border, tokens.surface)}>
        <Smartphone aria-hidden="true" className={cn('size-6', tokens.textBrand)} />
        <p className="text-sm font-semibold">{pt('qrTitle')}</p>
        <p className={cn('flex-1 text-xs leading-5', tokens.textSecondary)}>{pt('qrHint')}</p>
        <Button type="button" size="md" variant="secondary" onClick={() => start(false)} disabled={!qrAvailable || busy}>{t('generate')}</Button>
      </div>
    </div> : <div className="flex flex-wrap gap-2">
      <Button type="button" onClick={() => start(false)} disabled={!secure || busy} loading={busy}>{t(value ? 'retake' : 'generate')}</Button>
      {sameDevice && <Button type="button" variant="ghost" onClick={() => start(true)} disabled={!secure || busy}>{t('useCamera')}</Button>}
    </div>}
    {problem && <Alert tone="error">{t(problem)}</Alert>}
    <p className={cn('text-sm leading-6', tokens.textSecondary)}>{t('cameraHelp')} {' '}<Link href="/contact" className={cn('underline underline-offset-2',tokens.textBrand)}>{t('contactSupport')}</Link></p>
    {!value && !session && <CaptureAssistance role={role} onAssistedCapture={cameraAvailable && secure && !busy && !session ? () => start(true) : undefined} />}
    <p className={cn('flex items-center gap-2 text-xs', tokens.textMuted)}><ShieldCheck className="size-4 shrink-0"/>{t('privacy')}</p>
  </section>;
}
