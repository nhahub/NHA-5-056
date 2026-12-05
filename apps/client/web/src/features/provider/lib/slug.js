import { PUBLIC_PROVIDERS_BASE } from '../constants/routes';

const OBJECT_ID_AT_END = /([a-f\d]{24})$/i;

/** Keeps Arabic and Latin letters and digits, joins words with "-". */
export function slugifyName(name = '') {
  return name
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

/** "سارة-إبراهيم-673f4e24a8b1234567894444": readable for people and search engines, stable by id. */
export function providerSlug({ id, fullName }) {
  const name = slugifyName(fullName);
  return name ? `${name}-${id}` : String(id);
}

export function idFromSlug(slug) {
  let value = slug ?? '';
  try {
    value = decodeURIComponent(value);
  } catch {
    // keep the raw value
  }
  const match = OBJECT_ID_AT_END.exec(value);
  return match ? match[1].toLowerCase() : null;
}

export function publicProfilePath(provider) {
  return `${PUBLIC_PROVIDERS_BASE}/${providerSlug(provider)}`;
}
