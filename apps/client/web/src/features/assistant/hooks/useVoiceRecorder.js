'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { canRecordVoice, MAX_VOICE_MS, MediaError, recorderType, toWav } from '../lib/media';

const MIN_MS = 600;

const startError = (error) => {
  if (error?.name === 'NotAllowedError' || error?.name === 'SecurityError') return 'denied';
  if (error?.name === 'NotFoundError' || error?.name === 'OverconstrainedError') return 'noMic';
  return 'failed';
};

/**
 * A voice note, WhatsApp style: start() asks for the mic and records; finish() stops and hands a WAV to onRecorded;
 * cancel() throws it away. It stops by itself after a minute. The level meter is drawn straight on `meterRef`
 * (a --level CSS variable, 0..1) so the mic never re-renders the chat.
 * status: 'idle' | 'starting' | 'recording' | 'encoding'; error: 'denied' | 'noMic' | 'failed' | 'tooShort' | null
 */
export function useVoiceRecorder({ onRecorded }) {
  const [status, setStatus] = useState('idle');
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState(null);
  const meterRef = useRef(null);
  const session = useRef(null);
  const onRecordedRef = useRef(onRecorded);

  useEffect(() => {
    onRecordedRef.current = onRecorded;
  }, [onRecorded]);

  const teardown = useCallback(() => {
    const s = session.current;
    session.current = null;
    if (!s) return;
    cancelAnimationFrame(s.frame);
    clearInterval(s.clock);
    clearTimeout(s.limit);
    s.stream?.getTracks().forEach((track) => track.stop());
    s.audio?.close?.().catch(() => {});
  }, []);

  const stop = useCallback(
    (keep) => {
      const s = session.current;
      if (!s?.recorder || s.recorder.state === 'inactive') return;
      s.keep = keep;
      s.recorder.stop();
    },
    []
  );

  const start = useCallback(async () => {
    if (session.current || !canRecordVoice()) return;
    setError(null);
    setElapsed(0);
    setStatus('starting');
    const s = { keep: false, chunks: [], startedAt: 0 };
    session.current = s;
    try {
      s.stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 },
      });
    } catch (err) {
      teardown();
      setStatus('idle');
      setError(startError(err));
      return;
    }
    if (session.current !== s) {
      s.stream.getTracks().forEach((track) => track.stop());
      return;
    }

    // Live level for the meter
    try {
      const Context = window.AudioContext || window.webkitAudioContext;
      s.audio = new Context();
      const analyser = s.audio.createAnalyser();
      analyser.fftSize = 512;
      s.audio.createMediaStreamSource(s.stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      const draw = () => {
        analyser.getByteTimeDomainData(samples);
        let peak = 0;
        for (let i = 0; i < samples.length; i += 1) peak = Math.max(peak, Math.abs(samples[i] - 128));
        meterRef.current?.style.setProperty('--level', Math.min(1, peak / 64).toFixed(3));
        s.frame = requestAnimationFrame(draw);
      };
      draw();
    } catch {
      // no meter: recording still works
    }

    const type = recorderType();
    s.recorder = new MediaRecorder(s.stream, type ? { mimeType: type } : undefined);
    s.recorder.ondataavailable = (event) => {
      if (event.data?.size) s.chunks.push(event.data);
    };
    s.recorder.onstop = async () => {
      const duration = Date.now() - s.startedAt;
      const blob = new Blob(s.chunks, { type: s.recorder.mimeType || type || 'audio/webm' });
      teardown();
      if (!s.keep) {
        setStatus('idle');
        return;
      }
      if (duration < MIN_MS || !blob.size) {
        setStatus('idle');
        setError('tooShort');
        return;
      }
      setStatus('encoding');
      try {
        const wav = await toWav(blob);
        await onRecordedRef.current?.(wav);
      } catch (err) {
        setError(err instanceof MediaError ? err.code === 'voiceFailed' ? 'failed' : err.code : 'failed');
      } finally {
        setStatus('idle');
      }
    };
    s.recorder.start(250);
    s.startedAt = Date.now();
    setStatus('recording');
    s.clock = setInterval(() => setElapsed(Date.now() - s.startedAt), 250);
    s.limit = setTimeout(() => stop(true), MAX_VOICE_MS);
  }, [stop, teardown]);

  // Leaving the chat while recording throws the recording away
  useEffect(
    () => () => {
      const s = session.current;
      if (s?.recorder && s.recorder.state !== 'inactive') {
        s.keep = false;
        s.recorder.stop();
      }
      teardown();
    },
    [teardown]
  );

  return {
    supported: canRecordVoice(),
    status,
    elapsed,
    error,
    meterRef,
    start,
    finish: useCallback(() => stop(true), [stop]),
    cancel: useCallback(() => stop(false), [stop]),
    clearError: useCallback(() => setError(null), []),
  };
}
