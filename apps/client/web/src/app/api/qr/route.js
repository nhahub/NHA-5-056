import QRCode from 'qrcode';
import { SITE_URL } from '@/lib/site';

// Only public provider links: /providers/<24-hex id>. Anything else is rejected.
const PATH = /^\/providers\/[a-f\d]{24}$/i;

/** Dark modules as one path, merging horizontal runs (small SVG, crisp at any size). */
function toSvg(text) {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' });
  const { size, data } = modules;
  let d = '';
  for (let y = 0; y < size; y += 1) {
    let x = 0;
    while (x < size) {
      if (!data[y * size + x]) {
        x += 1;
        continue;
      }
      const start = x;
      while (x < size && data[y * size + x]) x += 1;
      d += `M${start} ${y}h${x - start}v1h${start - x}z`;
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" shape-rendering="crispEdges"><path d="${d}"/></svg>`;
}

export function GET(request) {
  const path = new URL(request.url).searchParams.get('path') ?? '';
  if (!PATH.test(path)) return new Response('Bad request', { status: 400 });

  return new Response(toSvg(`${SITE_URL}${path}`), {
    headers: {
      'content-type': 'image/svg+xml; charset=utf-8',
      'cache-control': 'public, max-age=31536000, immutable',
      'x-content-type-options': 'nosniff',
    },
  });
}
