/** The banner color of a provider's card: one of four brand palettes, stable per provider. */
export const CARD_PALETTES = ['teal', 'sunrise', 'lagoon', 'dusk'];

export function paletteOf(id) {
  const text = String(id ?? '');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) >>> 0;
  return CARD_PALETTES[hash % CARD_PALETTES.length];
}
