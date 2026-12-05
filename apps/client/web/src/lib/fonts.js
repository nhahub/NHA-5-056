import { Amiri, IBM_Plex_Sans_Arabic, Instrument_Serif } from 'next/font/google';

/** Main typeface (Arabic + Latin). */
export const plexArabic = IBM_Plex_Sans_Arabic({
  subsets: ['arabic', 'latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plex',
  display: 'swap',
});

/**
 * Accent faces: one word per auth title, like an editorial serif.
 * Imported only by the auth layout, so other pages never download them.
 */
export const accentArabic = Amiri({
  subsets: ['arabic'],
  weight: '400',
  variable: '--font-accent-ar',
  display: 'swap',
});

export const accentLatin = Instrument_Serif({
  subsets: ['latin'],
  weight: '400',
  style: 'italic',
  variable: '--font-accent-en',
  display: 'swap',
});
