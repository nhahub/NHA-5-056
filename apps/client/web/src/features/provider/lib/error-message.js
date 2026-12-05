/**
 * The Client API answers with English messages; the UI shows localized ones by status,
 * plus a few known business cases. Keys live under provider.errors.*
 */
export function providerErrorMessage(error, t, { fallback = 'errors.generic' } = {}) {
  if (!error) return null;
  if (error.name === 'UploadPrepError') return t(error.code === 'size' ? 'errors.tooLarge' : 'errors.fileType');
  const message = error.message ?? '';
  if (error.status === 0) return t('errors.network');
  if (error.status === 401) return t('errors.session');
  if (error.status === 403) return t('errors.forbidden');
  if (error.status === 404) return t('errors.notFound');
  if (/missing required documents/i.test(message)) return t('errors.missingDocuments');
  if (/already have an active|already approved/i.test(message)) return t('errors.alreadySubmitted');
  if (/signature mismatch|not allowed|file type|photo extension|could not be decoded|still images only/i.test(message)) return t('errors.fileType');
  if (/exceeds maximum|too large|5\s?MB/i.test(message) || error.status === 413) return t('errors.tooLarge');
  if (error.status === 409) return t('errors.conflict');
  if (error.status >= 500) return t('errors.server');
  return t(fallback);
}

/** express-validator errors → [{ field, message }] for react-hook-form setError. */
export function apiFieldErrors(error) {
  const list = error?.details?.errors;
  return Array.isArray(list) ? list.filter((item) => item?.field) : [];
}
