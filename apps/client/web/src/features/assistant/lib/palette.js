/**
 * The mascot's colors, read once in the browser from the assistant's color set (components/tones.css), so the 3D
 * mascot always matches the chat. The named colors are only a safety net if the widget is not on the page yet.
 */
const TOKENS = {
  shell: ['--asst-mascot-shell', 'darkorange'],
  shellDeep: ['--asst-mascot-shell-deep', 'chocolate'],
  ink: ['--asst-mascot-ink', 'black'],
  deep: ['--asst-mascot-detail', 'darkslategray'],
  glow: ['--asst-mascot-glow', 'peachpuff'],
  swirlDeep: ['--asst-mascot-swirl-deep', 'saddlebrown'],
};

let cached = null;

/**
 * three.js and canvas need plain rgb(): the browser resolves var() and color-mix() on a hidden element,
 * then a 1×1 canvas turns any color it computed into rgb.
 */
function resolver(root) {
  const probe = document.createElement('span');
  probe.hidden = true;
  root.appendChild(probe);
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  return {
    read([token, fallback]) {
      probe.style.color = fallback;
      probe.style.color = `var(${token}, ${fallback})`;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = fallback;
      ctx.fillStyle = getComputedStyle(probe).color;
      ctx.fillRect(0, 0, 1, 1);
      const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
      return `rgb(${r}, ${g}, ${b})`;
    },
    done: () => probe.remove(),
  };
}

export function getPalette() {
  if (cached) return cached;
  const root = typeof document === 'undefined' ? null : document.querySelector('.asst-widget-root');
  if (!root) return Object.fromEntries(Object.entries(TOKENS).map(([key, [, fallback]]) => [key, fallback]).concat([['white', 'white']]));
  const colors = resolver(root);
  cached = Object.fromEntries(Object.entries(TOKENS).map(([key, entry]) => [key, colors.read(entry)]));
  colors.done();
  // The eyes and the face glow stay white with every color set
  cached.white = 'white';
  return cached;
}
