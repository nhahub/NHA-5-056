/**
 * Pick a bilingual API field without changing contracts.
 * Prefers the locale-specific value, then the other language, then ''.
 * Personal names are not passed through here — callers display them as stored.
 */
export function localizedText(record, locale, field) {
  if (!record || typeof record !== 'object') return '';
  const latin = record[field];
  const arabic = record[`${field}Ar`] ?? record[`${field}_ar`] ?? record[`${field}Arabic`];
  const primary = locale === 'ar' ? arabic : latin;
  const fallback = locale === 'ar' ? latin : arabic;
  return String(primary || fallback || '').trim();
}
