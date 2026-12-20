import { getPalette } from './palette';

/**
 * The "thinking" swirl: crescents around a glowing core, in the brand teal. Drawn once on a canvas, then used as the
 * 3D visor texture and as the background of the small round avatar in the chat. No image files.
 */
function disc(ctx, x, y, r, fill) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function cut(ctx, x, y, r) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function linear(ctx, x0, y0, x1, y1, [a, b]) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  g.addColorStop(0, a);
  g.addColorStop(1, b);
  return g;
}

export function drawSwirl(ctx, size) {
  const p = getPalette();
  const u = size;
  const c = size / 2;
  ctx.clearRect(0, 0, size, size);

  disc(ctx, c, c, 0.5 * u, linear(ctx, 0, 0, u, u, [p.glow, p.shellDeep]));
  cut(ctx, c + 0.025 * u, c - 0.035 * u, 0.436 * u);

  disc(ctx, c + 0.012 * u, c - 0.022 * u, 0.405 * u, linear(ctx, u, 0, 0, u, [p.shell, p.swirlDeep]));
  cut(ctx, c + 0.035 * u, c - 0.05 * u, 0.332 * u);

  const cx = c + 0.03 * u;
  const cy = c - 0.04 * u;
  const core = ctx.createRadialGradient(cx + 0.09 * u, cy - 0.09 * u, 0.02 * u, cx, cy, 0.3 * u);
  core.addColorStop(0, p.white);
  core.addColorStop(0.45, p.glow);
  core.addColorStop(1, p.shellDeep);
  disc(ctx, cx, cy, 0.295 * u, core);

  ctx.save();
  ctx.strokeStyle = p.white;
  ctx.globalAlpha = 0.95;
  ctx.lineWidth = 0.02 * u;
  ctx.lineCap = 'round';
  ctx.shadowColor = p.white;
  ctx.shadowBlur = 0.05 * u;
  ctx.beginPath();
  ctx.arc(cx, cy, 0.28 * u, -Math.PI * 0.64, Math.PI * 0.1);
  ctx.stroke();
  ctx.restore();
}

export function createSwirlCanvas(size = 256) {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  drawSwirl(ctx, size);
  return canvas;
}

let cachedUrl = null;
export function getSwirlDataUrl(size = 160) {
  if (cachedUrl) return cachedUrl;
  const canvas = createSwirlCanvas(size);
  cachedUrl = canvas ? canvas.toDataURL('image/png') : null;
  return cachedUrl;
}
