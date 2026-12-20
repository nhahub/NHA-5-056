// Decodes one camera frame off the page thread (used where the browser has no BarcodeDetector).
import jsQR from 'jsqr';

self.onmessage = (event) => {
  const { id, width, height, data } = event.data || {};
  let text = null;
  try {
    const result = jsQR(new Uint8ClampedArray(data), width, height, { inversionAttempts: 'dontInvert' });
    text = result?.data ?? null;
  } catch {
    text = null;
  }
  self.postMessage({ id, text });
};
