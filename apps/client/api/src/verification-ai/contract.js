'use strict';
const CHECKS = ['front_quality','back_quality','selfie_quality','face_match','anti_spoof','ocr','name_match','birth_match','document_authenticity','active_liveness'];
const VALUES = ['pass','review','unavailable','not_checked'];
const VERSION = 't14b-ai-v1';
const enabled = () => process.env.VERIFICATION_AI_ENABLED === 'true';
function initialState(consent, now = new Date()) {
  if (!enabled() || consent !== true) return undefined;
  return { state:'queued', consentVersion:VERSION, consentAt:now, attempts:0, nextAttemptAt:now };
}
function sanitizeResult(result, backRequired = false) {
  if (!result || result.version !== VERSION || !result.checks || CHECKS.some(k => !VALUES.includes(result.checks[k]))) throw new Error('Invalid AI result');
  const checks = Object.fromEntries(CHECKS.map(k => [k,result.checks[k]]));
  // The local prototype never establishes active liveness or issuer authenticity.
  checks.active_liveness = checks.document_authenticity = 'not_checked';
  const expected = ['front_quality','selfie_quality','face_match','anti_spoof','ocr','name_match','birth_match', ...(backRequired ? ['back_quality'] : [])];
  const recommendation = expected.some(k => ['unavailable','not_checked'].includes(checks[k])) ? 'manual_review' : expected.some(k => checks[k] === 'review') ? 'additional_review' : 'prechecks_passed';
  return { version:VERSION, checks, recommendation };
}
module.exports = { CHECKS, VALUES, VERSION, enabled, initialState, sanitizeResult };
