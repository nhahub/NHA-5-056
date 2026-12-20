'use client';
import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Camera, ShieldCheck, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Alert } from '@/components/ui/Alert';
import { tokens } from '@/components/ui/tokens';
import { cn } from '@/lib/utils/cn';
import { Link } from '@/i18n/navigation';
import { CaptureAssistance } from '../components/CaptureAssistance';
import { inspectCapture, uploadCapture } from '../api/capture';
import { checkProblem } from '../lib/check-problems';

// Refusals of the automatic selfie check: shown with the reason, and the camera can be opened again.
const CHECK_CODES = ['SELFIE_REJECTED', 'VERIFICATION_CHECK_UNAVAILABLE', 'ID_FRONT_REQUIRED'];

export function PatientCameraCapturePage({ role = 'patient', embedded = false, sessionCredentials = null, onComplete }) {
  const t = useTranslations(role === 'provider' ? 'provider.identityCapture' : 'patient.verification.capture');
  const pt = useTranslations('patient.verification.capture');
  const tv = useTranslations('patient.verification');
  const [checkText, setCheckText] = useState('');
  const video = useRef(null), stream = useRef(null), credentials = useRef(null), abort = useRef(null), alive = useRef(false);
  const [state, setState] = useState('checking');
  const [problem, setProblem] = useState('');
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState(null);
  const [consent, setConsent] = useState(false);
  const opening = useRef(false), capturing = useRef(false), sending = useRef(false);
  function stop() { stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; if (video.current) video.current.srcObject = null; }
  useEffect(() => {
    alive.current = true;
    const controller = new AbortController(); abort.current = controller;
    const parts = embedded ? [] : window.location.hash.slice(1).split('.');
    if (embedded) credentials.current = sessionCredentials;
    else if (parts.length === 2 && /^[a-f0-9]{32}$/.test(parts[0]) && /^[A-Za-z0-9_-]{43}$/.test(parts[1])) credentials.current = { captureId: parts[0], secret: parts[1] };
    // Remove the capability from history immediately. Refresh requires rescanning.
    if (!embedded && window.location.hash) window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
    if (!credentials.current) { setState('invalid'); }
    else inspectCapture(credentials.current, controller.signal, role).then(() => { if (alive.current && !controller.signal.aborted) setState('ready'); }).catch(() => { if (alive.current && !controller.signal.aborted) setState('invalid'); });
    return () => { alive.current = false; controller.abort(); stop(); };
  }, [role, embedded, sessionCredentials]);
  useEffect(() => {
    if (!photo) { setPreview(null); return; }
    const url = URL.createObjectURL(photo); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);
  async function openCamera() {
    if (opening.current) return;
    opening.current = true;
    setProblem(''); setCheckText(''); setPhoto(null); setState('opening');
    try {
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) throw new Error('camera');
      const signal = abort.current.signal;
      await inspectCapture(credentials.current, signal, role);
      if (signal.aborted) return;
      const media = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 960 } } });
      if (!alive.current || signal.aborted) { media.getTracks().forEach(track => track.stop()); return; }
      stream.current = media;
      video.current.srcObject = media;
      await video.current.play();
      if (alive.current) setState('camera');
    } catch (_) { stop(); if (alive.current) { setState('ready'); setProblem('cameraError'); } }
    finally { opening.current = false; }
  }
  function capture() {
    if (capturing.current) return;
    const element = video.current;
    if (!element || element.videoWidth < 320 || element.videoHeight < 320) { setProblem('cameraError'); return; }
    const ratio = Math.min(1, 1600 / Math.max(element.videoWidth, element.videoHeight));
    const canvas = document.createElement('canvas'); canvas.width = Math.round(element.videoWidth * ratio); canvas.height = Math.round(element.videoHeight * ratio);
    const context = canvas.getContext('2d');
    if (!context) { setProblem('cameraError'); return; }
    context.drawImage(element, 0, 0, canvas.width, canvas.height);
    capturing.current = true;
    canvas.toBlob(blob => { capturing.current = false; if (!alive.current) return; if (!blob) { setProblem('cameraError'); return; } setPhoto(blob); stop(); setState('review'); }, 'image/jpeg', 0.9);
  }
  async function send() {
    if (!photo || !consent || state !== 'review' || sending.current) return;
    sending.current = true; setState('sending'); setProblem(''); setCheckText('');
    try { const result = await uploadCapture(credentials.current, new File([photo], 'selfie.jpg', { type: 'image/jpeg' }), abort.current.signal, role); if (alive.current) { setPhoto(null); credentials.current = null; setState('done'); if (embedded) onComplete?.(result); } }
    catch (error) {
      if (!alive.current) return;
      setState(error?.code === 'CAPTURE_UNAVAILABLE' ? 'invalid' : 'review');
      if (CHECK_CODES.includes(error?.code)) setCheckText(checkProblem(error, tv).text);
      else setProblem('sendError');
    }
    finally { sending.current = false; }
  }
  const Wrapper = embedded ? 'div' : 'main';
  const Heading = embedded ? 'h4' : 'h1';
  return <Wrapper className={embedded ? 'space-y-3' : 'mx-auto max-w-lg space-y-4 px-4 py-6'}>
    <section className={cn('space-y-4 rounded-2xl border p-5', tokens.border, tokens.surface)}>
      <div className="flex gap-3"><ShieldCheck className={cn('size-7 shrink-0', tokens.textBrand)}/><div><Heading className="text-xl font-semibold">{t('mobileTitle')}</Heading><p className={cn('mt-1 text-sm', tokens.textSecondary)}>{t('mobileIntro')}</p></div></div>
      {state === 'checking' && <p role="status">{t('checking')}</p>}
      {state === 'invalid' && <Alert tone="error">{embedded ? pt('deviceInvalid') : t('invalid')}</Alert>}
      {state === 'ready' && <><label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={consent} onChange={event => setConsent(event.target.checked)} className="mt-1"/>{t('consent')}</label><Button type="button" disabled={!consent} onClick={openCamera}><Camera className="size-4"/>{t('open')}</Button></>}
      {/* Keep the element mounted while camera permission resolves. */}
      <video ref={video} playsInline muted className={cn('aspect-[3/4] w-full max-h-[420px] rounded-2xl bg-black object-contain', !['opening','camera'].includes(state) && 'hidden')} />
      {state === 'opening' && <p role="status">{t('opening')}</p>}
      {state === 'camera' && <Button type="button" onClick={capture}>{t('take')}</Button>}
      {['review','sending'].includes(state) && <><p>{t('review')}</p>{preview && /* eslint-disable-next-line @next/next/no-img-element */ <img src={preview} alt={t('preview')} className="max-h-[420px] w-full rounded-2xl object-contain"/>}<div className="flex flex-wrap gap-2"><Button type="button" onClick={send} disabled={state === 'sending'} loading={state === 'sending'}>{t('send')}</Button><Button type="button" variant="ghost" disabled={state === 'sending'} onClick={openCamera}>{t('retake')}</Button></div></>}
      {state === 'done' && <div className={cn('space-y-2 rounded-xl p-4', tokens.fillSuccessSoft, tokens.textSuccess)} role="status"><CheckCircle2 className="size-7"/><p className="font-semibold">{t('done')}</p><p className="text-sm">{t('doneHint')}</p></div>}
      {checkText && <Alert tone="error">{checkText}</Alert>}
      {problem && <Alert tone="error">{embedded && problem === 'cameraError' ? pt('deviceCameraError') : embedded && problem === 'sendError' ? pt('deviceSendError') : t(problem)}</Alert>}
      {!embedded && (state === 'invalid' || problem === 'cameraError') && <CaptureAssistance role={role} />}
      {!embedded && ['done','invalid','ready'].includes(state) && <Link href={role === 'provider' ? '/provider/setup' : '/patient/verification'} className={cn('inline-block text-sm underline', tokens.textBrand)}>{t('back')}</Link>}
    </section>
  </Wrapper>;
}
