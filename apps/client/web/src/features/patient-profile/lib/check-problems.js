// What to tell the person when a photo is refused by the automatic check (codes from the Client API,
// src/verification-ai/gate.js). Messages live under patient.verification.* (photoIssues, selfieIssues, check).

export const ID_ISSUES = ['too_small', 'too_dark', 'too_bright', 'blurry', 'glare', 'too_far', 'cut_off', 'unreadable', 'not_document', 'card_expired'];
export const SELFIE_ISSUES = ['too_small', 'too_dark', 'too_bright', 'blurry', 'no_face', 'many_faces', 'face_small', 'face_not_matched', 'not_live'];
const RETAKE = ['idDocument', 'idBackDocument', 'selfie', 'profile'];

const body = (failure) => (failure?.details && typeof failure.details === 'object' ? failure.details : {});
const issuesOf = (failure, allowed) => (Array.isArray(body(failure).issues) ? body(failure).issues.filter((issue) => allowed.includes(issue)) : []);

function selfieText(failure, t) {
  const issues = issuesOf(failure, SELFIE_ISSUES);
  const text = issues.length ? issues.map((issue) => t(`selfieIssues.${issue}`)).join(' ') : t('selfieIssues.generic');
  const left = body(failure).attemptsLeft;
  return issues.includes('face_not_matched') && Number.isInteger(left) && left > 0 ? `${text} ${t('check.attemptsLeft', { count: left })}` : text;
}

/**
 * One uploaded photo was not accepted. Returns { text, canRetrySame } — retrying the same file only helps when the
 * check could not run (busy service, network), never when the photo itself has a problem.
 */
export function checkProblem(failure, t, { maxSizeMB = 5 } = {}) {
  if (failure?.status === 413) return { text: t('upload.errors.tooLarge', { max: maxSizeMB }), canRetrySame: false };
  switch (failure?.code) {
    case 'VERIFICATION_CHECK_UNAVAILABLE':
      return { text: t('check.unavailable'), canRetrySame: true };
    case 'IDENTITY_DOCUMENT_REJECTED': {
      const issues = issuesOf(failure, ID_ISSUES);
      return { text: issues.length ? issues.map((issue) => t(`photoIssues.${issue}`)).join(' ') : t('errors.codes.IDENTITY_DOCUMENT_REJECTED'), canRetrySame: false };
    }
    case 'SELFIE_REJECTED':
      return { text: selfieText(failure, t), canRetrySame: false };
    case 'ID_FRONT_REQUIRED':
      return { text: t('check.idFrontFirst'), canRetrySame: false };
    default:
      return { text: failure?.status === 0 ? t('check.network') : t('upload.errors.uploadFailed'), canRetrySame: true };
  }
}

// Same format as the card panel (CardReadNotice), so both show the date the same way.
const formatDay = (day, locale) => {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isFinite(date.getTime()) ? new Intl.DateTimeFormat(locale === 'ar' ? 'ar-EG' : 'en-GB', { dateStyle: 'long', timeZone: 'UTC' }).format(date) : day;
};

/**
 * The submission was stopped by the checks. Returns { text, retake } or null for other errors; retake is the step to
 * go back to ('idDocument' | 'idBackDocument' | 'selfie' | 'profile').
 */
export function submitProblem(failure, t, locale) {
  const details = body(failure);
  const retake = RETAKE.includes(details.retake) ? details.retake : null;
  switch (failure?.code) {
    case 'VERIFICATION_CHECK_UNAVAILABLE':
      return { text: t('check.unavailable'), retake: null };
    case 'IDENTITY_DOCUMENT_REJECTED': {
      const photo = retake === 'idBackDocument' ? t('steps.idBackDocument') : t('checks.id.title');
      return { text: `${photo}: ${checkProblem(failure, t).text}`, retake: retake || 'idDocument' };
    }
    case 'SELFIE_REJECTED':
      return { text: `${t('checks.selfie.title')}: ${selfieText(failure, t)}`, retake: 'selfie' };
    case 'VERIFICATION_REJECTED': {
      const issues = Array.isArray(details.issues) ? details.issues : [];
      if (issues.includes('birth_mismatch')) {
        return { text: details.cardBirthDate ? t('check.birthMismatch', { date: formatDay(details.cardBirthDate, locale) }) : t('check.birthMismatchPlain'), retake: 'profile' };
      }
      if (issues.includes('name_not_arabic')) return { text: t('check.nameNotArabicPlain'), retake: 'profile' };
      if (issues.includes('gender_mismatch')) {
        return { text: ['male', 'female'].includes(details.cardGender) ? t('check.genderMismatch', { gender: t(`check.gender.${details.cardGender}`) }) : t('check.genderMismatchPlain'), retake: 'profile' };
      }
      if (issues.includes('card_expired')) return { text: t('photoIssues.card_expired'), retake: retake || 'idDocument' };
      return { text: t('errors.codes.fallback'), retake: null };
    }
    default:
      return null;
  }
}
