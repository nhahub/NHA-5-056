/**
 * Photos and voice notes, prepared in the browser before upload:
 * - photos: upright (EXIF), at most 1600 px, JPEG (small uploads, and the API re-encodes them again)
 * - voice notes: recorded with MediaRecorder (webm/ogg/mp4 depending on the browser), then turned into a 16 kHz mono
 *   WAV that every model provider accepts
 */

export const MAX_FILES = 3;
export const MAX_IMAGE_BYTES = 25 * 1024 * 1024; // before resizing: large phone photos are fine
export const MAX_VOICE_MS = 60 * 1000;
const IMAGE_EDGE = 1600;
const VOICE_RATE = 16000;

export class MediaError extends Error {
  constructor(code) {
    super(code);
    this.code = code;
  }
}

export const isImageFile = (file) => Boolean(file && typeof file.type === 'string' && file.type.startsWith('image/'));

/** A JPEG Blob of the photo, upright and at most IMAGE_EDGE px on its long side. */
export async function prepareImage(file) {
  if (!isImageFile(file)) throw new MediaError('type');
  if (file.size > MAX_IMAGE_BYTES) throw new MediaError('tooLarge');
  let bitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    // HEIC on a browser that cannot open it, a broken file...
    throw new MediaError('type');
  }
  try {
    const scale = Math.min(1, IMAGE_EDGE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white'; // transparent PNGs get a white background, like on paper
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
    if (!blob) throw new MediaError('type');
    return { blob, width, height };
  } finally {
    bitmap.close?.();
  }
}

export function canRecordVoice() {
  return typeof window !== 'undefined' && typeof window.MediaRecorder === 'function' && Boolean(navigator.mediaDevices?.getUserMedia);
}

/** The best format this browser records in (Chrome webm/opus, Firefox ogg/opus, Safari mp4/aac). */
export function recorderType() {
  const types = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4', 'audio/webm'];
  return types.find((type) => window.MediaRecorder.isTypeSupported?.(type)) || '';
}

/** Any recorded audio Blob → 16 kHz mono 16-bit WAV. */
export async function toWav(blob) {
  const Context = window.AudioContext || window.webkitAudioContext;
  const context = new Context();
  let decoded;
  try {
    decoded = await context.decodeAudioData(await blob.arrayBuffer());
  } catch {
    throw new MediaError('voiceFailed');
  } finally {
    context.close?.();
  }
  const length = Math.max(1, Math.ceil(decoded.duration * VOICE_RATE));
  const offline = new OfflineAudioContext(1, length, VOICE_RATE);
  const source = offline.createBufferSource();
  source.buffer = decoded;
  source.connect(offline.destination);
  source.start();
  const rendered = await offline.startRendering();
  const samples = rendered.getChannelData(0);

  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const write = (offset, text) => [...text].forEach((ch, i) => view.setUint8(offset + i, ch.charCodeAt(0)));
  write(0, 'RIFF');
  view.setUint32(4, 36 + samples.length * 2, true);
  write(8, 'WAVE');
  write(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, VOICE_RATE, true);
  view.setUint32(28, VOICE_RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, samples.length * 2, true);
  for (let i = 0; i < samples.length; i += 1) {
    const v = Math.max(-1, Math.min(1, samples[i]));
    view.setInt16(44 + i * 2, v < 0 ? v * 0x8000 : v * 0x7fff, true);
  }
  return { blob: new Blob([buffer], { type: 'audio/wav' }), durationMs: Math.round(decoded.duration * 1000) };
}

/** "0:07", "1:00" */
export function formatDuration(ms) {
  const total = Math.max(0, Math.round((ms || 0) / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
