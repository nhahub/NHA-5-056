/**
 * Colors and copy for the generated Open Graph image. The image renderer (Satori) can't read CSS variables,
 * so this file mirrors the hero/badge values in tokens-to-add.css — keep the two in sync.
 */
export const OG_COLORS = Object.freeze({
  bg: '#075458',
  bg2: '#032d30',
  fg: '#ffffff',
  muted: '#b3d8d9',
  accent: '#a6e5e4',
  shape: 'rgba(255, 255, 255, 0.06)',
  pill: 'rgba(255, 255, 255, 0.1)',
  pillBorder: 'rgba(255, 255, 255, 0.28)',
  ring: '#e9f5f5',
  photoBg: '#0f7075',
});

// Satori measures multi-word Arabic badly, so the image uses one-word Arabic text (first name) and English labels.
export const OG_PROFESSION = Object.freeze({ nurse: 'Home nursing', physio: 'Physiotherapy', other: 'Home care' });
