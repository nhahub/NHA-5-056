'use client';

// Reads a QR code from a playing <video>.
//   * Chrome / Android: the browser's own BarcodeDetector (fast, native).
//   * iPhone Safari, Firefox and others: jsQR in a Web Worker on a downscaled frame, so the page
//     stays smooth while it scans. If a worker cannot start, jsQR runs on the page instead.
// Only loaded when the provider opens the scanner, so it adds nothing to the page itself.

const MAX_SIDE = 640;
const WORKER_TIMEOUT_MS = 1500;

async function nativeReader() {
  if (typeof window === 'undefined' || !('BarcodeDetector' in window)) return null;
  try {
    const formats = await window.BarcodeDetector.getSupportedFormats?.();
    if (Array.isArray(formats) && !formats.includes('qr_code')) return null;
    const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
    return {
      kind: 'native',
      async read(video) {
        const results = await detector.detect(video);
        return results.find((result) => typeof result.rawValue === 'string')?.rawValue ?? null;
      },
      close() {},
    };
  } catch {
    return null;
  }
}

function startWorker() {
  try {
    return new Worker(new URL('./qr-decode.worker.js', import.meta.url), { type: 'module' });
  } catch {
    return null;
  }
}

async function scriptReader() {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) return null;
  let worker = startWorker();
  let decode = null;
  const pending = new Map();
  let sequence = 0;

  const switchToMainThread = async () => {
    worker?.terminate();
    worker = null;
    pending.forEach((resolve) => resolve(null));
    pending.clear();
    decode = (await import('jsqr')).default;
  };
  if (worker) {
    worker.onmessage = (event) => {
      const { id, text } = event.data || {};
      pending.get(id)?.(typeof text === 'string' ? text : null);
      pending.delete(id);
    };
    worker.onerror = () => { void switchToMainThread(); };
  } else {
    await switchToMainThread();
  }

  return {
    kind: 'script',
    async read(video) {
      const width = video.videoWidth;
      const height = video.videoHeight;
      if (!width || !height) return null;
      const scale = Math.min(1, MAX_SIDE / Math.max(width, height));
      const w = Math.max(1, Math.round(width * scale));
      const h = Math.max(1, Math.round(height * scale));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      context.drawImage(video, 0, 0, w, h);
      const image = context.getImageData(0, 0, w, h);
      if (worker) {
        const id = ++sequence;
        return new Promise((resolve) => {
          pending.set(id, resolve);
          worker.postMessage({ id, width: w, height: h, data: image.data.buffer }, [image.data.buffer]);
          window.setTimeout(() => {
            if (!pending.has(id)) return;
            pending.delete(id);
            resolve(null);
          }, WORKER_TIMEOUT_MS);
        });
      }
      if (!decode) return null;
      return decode(image.data, w, h, { inversionAttempts: 'dontInvert' })?.data ?? null;
    },
    close() {
      worker?.terminate();
      worker = null;
      pending.forEach((resolve) => resolve(null));
      pending.clear();
    },
  };
}

/** A reader for this browser, or null when it cannot read QR codes at all. */
export async function createQrReader() {
  return (await nativeReader()) ?? (await scriptReader());
}

/** The patient's QR holds only the one-time token (43 URL-safe characters). */
export const isVisitToken = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
