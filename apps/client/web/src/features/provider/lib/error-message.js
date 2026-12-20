/**
 * The Client API answers with English messages; the UI shows localized ones by status,
 * plus a few known business cases. Keys live under provider.errors.*
 */
// Reasons the automatic document check can give (Client API src/verification-ai/gate.js).
const CHECK_ISSUES = ['too_small', 'too_dark', 'too_bright', 'blurry', 'glare', 'too_far', 'cut_off', 'unreadable', 'not_document', 'expired', 'card_expired'];
const isArabic = () => typeof document !== 'undefined' && document.documentElement.lang === 'ar';

/** A document refused by the automatic check: every reason, in one message. */
function checkMessage(error, t) {
  if (error.code === 'VERIFICATION_CHECK_UNAVAILABLE') return t('errors.check.unavailable');
  const body = error.details && typeof error.details === 'object' ? error.details : {};
  const issues = Array.isArray(body.issues) ? body.issues : [];
  if (issues.includes('wrong_document')) {
    const detected = body.detectedDocument;
    const name = detected ? (isArabic() ? detected.labelAr || detected.label : detected.label || detected.labelAr) : null;
    return name ? t('errors.check.wrongDocumentNamed', { name }) : t('errors.check.wrongDocument');
  }
  const known = issues.filter((issue) => CHECK_ISSUES.includes(issue));
  return known.length ? known.map((issue) => t(`errors.check.issues.${issue}`)).join(' ') : t('errors.check.refused');
}

export function providerErrorMessage(error, t, { fallback = 'errors.generic' } = {}) {
  if (!error) return null;
  if (error.name === 'UploadPrepError') return t(error.code === 'size' ? 'errors.tooLarge' : 'errors.fileType');
  if (['DOCUMENT_REJECTED', 'IDENTITY_DOCUMENT_REJECTED', 'VERIFICATION_CHECK_UNAVAILABLE'].includes(error.code)) return checkMessage(error, t);
  if (error.code === 'PROFILE_LOCKED') return t('errors.nameLocked');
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
