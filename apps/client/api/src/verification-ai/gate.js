'use strict';
// Mandatory automatic checks before identity photos and documents are accepted.
//
// VERIFICATION_AI_REQUIRED is on unless set to "false". Then:
//   * a file with a clear problem is refused at once with the reasons (blurry, glare, cut off, unreadable, wrong
//     document, expired, no face, face does not match the ID...), so the person replaces it right away
//   * a clean file is saved with what was checked, and only clean files reach the staff review
//   * when the AI service cannot answer, nothing is accepted unchecked: the person is asked to try again shortly
// With VERIFICATION_AI_REQUIRED=false and VERIFICATION_AI_ENABLED=true the older behaviour stays: clear problems
// are refused, and an unavailable service lets the file through to staff.
//
// The person is told what to fix, not how the check works.

const preflight = require('../document-ai/preflight');
const ai = require('./client');
const contract = require('./contract');
const { storedCardRead } = require('../utils/cardRead');
const { httpError } = require('../utils/httpError');

const required = () => process.env.VERIFICATION_AI_REQUIRED !== 'false';
const active = () => required() || process.env.VERIFICATION_AI_ENABLED === 'true';
// Face comparisons that may fail on a genuine person (an old ID photo): after this many, the selfie goes to staff
// flagged instead of being refused again. 0 = never.
const manualAfter = () => {
  const value = Number(process.env.VERIFICATION_AI_MANUAL_AFTER ?? 3);
  return Number.isInteger(value) && value >= 0 && value <= 20 ? value : 3;
};

const SELFIE_ISSUES = ['too_small', 'too_dark', 'too_bright', 'blurry', 'no_face', 'many_faces', 'face_small'];
const FACE_REASONS = ['face_not_matched', 'not_live'];
const PASSED = (check) => check?.quality === 'pass' && check?.ocr === 'pass';

const unavailableError = () => httpError(
  503,
  'The automatic check is not available right now. Please try again in a few minutes.',
  'VERIFICATION_CHECK_UNAVAILABLE'
);
const refused = (code, message, issues, extra = {}) => httpError(400, message, code, { issues, ...extra });

const today = () => {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
};
const isoDay = (value) => {
  if (!value) return null;
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toISOString().slice(0, 10) : null;
};

// A birth date saved at UTC midnight or at Cairo midnight (a few hours earlier in UTC) is the same day.
const sameDay = (cardDay, value) => {
  const date = new Date(value);
  if (!cardDay || !Number.isFinite(date.getTime())) return false;
  return [0, 3 * 60 * 60 * 1000].some((shift) => new Date(date.getTime() + shift).toISOString().slice(0, 10) === cardDay);
};

/** No check result at all (service off, busy or down): refuse when checks are required. */
function needAnswer(complete) {
  if (!complete && required()) throw unavailableError();
}

// ---------------------------------------------------------------- ID photos (patient and provider)

/**
 * The front or back of a national ID. Returns what to keep with the upload, or throws the refusal.
 * @returns {{ identityPreflight: object, cardRead: object|undefined }}
 */
async function checkIdPhoto(file, documentType, options = {}) {
  const result = await preflight.analyzeIdentityDocument(file, documentType, '', options);
  // No card text at all and the photo fails too: most likely not a photo of the card (a person, a screen...).
  // Saying "blurry" there sends people the wrong way, so name the real problem.
  if (result.quality === 'review' && result.ocr === 'review') {
    throw refused('IDENTITY_DOCUMENT_REJECTED', 'No ID card text was found in this photo.', ['not_document']);
  }
  const problem = preflight.identityProblem(result);
  if (problem?.reason === 'photo') throw refused('IDENTITY_DOCUMENT_REJECTED', 'The identity photo needs to be retaken.', problem.issues);
  if (problem) throw refused('IDENTITY_DOCUMENT_REJECTED', 'Identity text could not be read reliably. Upload a clear, unobscured document.', ['unreadable']);
  needAnswer(PASSED(result));
  const cardRead = storedCardRead(result.fields);
  if (cardRead?.cardExpiresAt && cardRead.cardExpiresAt.getTime() < today().getTime()) {
    throw refused('IDENTITY_DOCUMENT_REJECTED', 'This ID card has expired. Use a valid card.', ['card_expired']);
  }
  return { identityPreflight: { quality: result.quality, ocr: result.ocr, assessedAt: new Date() }, cardRead };
}

// ---------------------------------------------------------------- patient selfie (face against the ID)

const identityScope = (userId) => ({ userId, isActiveVersion: true, serviceAccessId: null, serviceCatalogId: null });

async function identityEvidence(userId) {
  const { UserDocument } = require('../models/UserDocument');
  const PatientProfile = require('../models/PatientProfile');
  const [front, back, profile] = await Promise.all([
    UserDocument.findOne({ ...identityScope(userId), documentType: 'national_id_front' }).sort({ uploadedAt: -1, _id: -1 }).lean(),
    UserDocument.findOne({ ...identityScope(userId), documentType: 'national_id_back' }).sort({ uploadedAt: -1, _id: -1 }).lean(),
    PatientProfile.findOne({ userId }).select('fullName dateOfBirth gender').lean(),
  ]);
  return { front, back, profile };
}

async function download(doc, { download: load } = {}) {
  if (load) return load(doc);
  const { downloadEvidence } = require('./evidence');
  const { createDownloadUrl } = require('../services/r2.service');
  try {
    return await downloadEvidence(doc.storageKey, doc.evidenceSha256, { sign: createDownloadUrl });
  } catch {
    throw unavailableError();
  }
}

/** The face check: one /v1/identity call. Returns the sanitized result plus the selfie's photo problems. */
async function compareFaces({ front, back, selfie, profile }, { fetchImpl } = {}) {
  const raw = await ai.post('/v1/identity', {
    front,
    selfie,
    ...(back ? { back } : {}),
    fullName: String(profile?.fullName || '').slice(0, 300),
    birthDate: isoDay(profile?.dateOfBirth) || '',
  }, { timeoutMs: 240_000, maxBytes: 16_384, ...(fetchImpl ? { fetchImpl } : {}) });
  const result = contract.sanitizeResult(raw, Boolean(back));
  const selfieIssues = Array.isArray(raw?.issues?.selfie) ? [...new Set(raw.issues.selfie.filter((i) => SELFIE_ISSUES.includes(i)))] : [];
  return { result, selfieIssues };
}

/** What a face-check result means for the selfie: { complete, problems, faceProblem }. */
function selfieFindings({ result, selfieIssues }) {
  const { checks } = result;
  const complete = ['selfie_quality', 'face_match', 'anti_spoof'].every((key) => ['pass', 'review'].includes(checks[key]));
  if (selfieIssues.length) return { complete, problems: selfieIssues, faceProblem: false };
  if (checks.selfie_quality === 'review') return { complete, problems: ['blurry'], faceProblem: false };
  if (checks.face_match === 'review') return { complete, problems: ['face_not_matched'], faceProblem: true };
  if (checks.anti_spoof === 'review') return { complete, problems: ['not_live'], faceProblem: true };
  return { complete, problems: [], faceProblem: false };
}

const binding = (front, back, profile) => ({
  frontSha: front.evidenceSha256 || null,
  backSha: back?.evidenceSha256 || null,
  fullName: String(profile?.fullName || ''),
  birthDate: isoDay(profile?.dateOfBirth),
});

/** Is a stored face check still about these ID photos and these profile details? */
function bound(check, front, back, profile) {
  if (!check || !front) return false;
  const now = binding(front, back, profile);
  return check.frontSha === now.frontSha && (check.backSha || null) === now.backSha && check.fullName === now.fullName && (check.birthDate || null) === now.birthDate;
}

async function recordMiss(userId, faceProblem) {
  const PatientProfile = require('../models/PatientProfile');
  if (!faceProblem) return 0;
  const updated = await PatientProfile.findOneAndUpdate(
    { userId },
    { $inc: { identityFaceMisses: 1 } },
    { returnDocument: 'after' }
  ).select('+identityFaceMisses').lean();
  return Number(updated?.identityFaceMisses || 0);
}

async function clearMisses(userId) {
  const PatientProfile = require('../models/PatientProfile');
  await PatientProfile.updateOne({ userId, identityFaceMisses: { $gt: 0 } }, { $set: { identityFaceMisses: 0 } });
}

/**
 * Check a patient selfie against the ID front already uploaded (and the back when there is one).
 * Returns the identityCheck record to keep with the selfie, or throws the refusal.
 * options.selfie: base64 of the selfie (default: file.buffer); options.download(doc) for tests.
 */
async function checkSelfie(userId, file, options = {}) {
  const { front, back, profile } = options.evidence || await identityEvidence(userId);
  if (!front) throw httpError(409, 'Upload the front of your national ID first.', 'ID_FRONT_REQUIRED');
  const [frontImage, backImage] = await Promise.all([download(front, options), back ? download(back, options) : Promise.resolve(undefined)]);
  let compared;
  try {
    compared = await compareFaces({ front: frontImage, back: backImage, selfie: file.buffer.toString('base64'), profile }, options);
  } catch {
    if (required()) throw unavailableError();
    return undefined;
  }
  const findings = selfieFindings(compared);
  if (!findings.complete && !findings.problems.length) {
    if (required()) throw unavailableError();
    return undefined;
  }
  let outcome = 'passed';
  if (findings.problems.length) {
    const misses = await recordMiss(userId, findings.faceProblem);
    const limit = manualAfter();
    // Several honest tries that still do not match: staff look at it instead of refusing forever.
    if (!(findings.faceProblem && limit > 0 && misses >= limit)) {
      throw refused('SELFIE_REJECTED', 'The selfie needs to be retaken.', findings.problems, findings.faceProblem && limit > 0 ? { attemptsLeft: Math.max(0, limit - misses) } : {});
    }
    outcome = 'flagged';
  } else {
    await clearMisses(userId);
  }
  return {
    version: compared.result.version,
    checks: compared.result.checks,
    recommendation: compared.result.recommendation,
    outcome,
    ...binding(front, back, profile),
    assessedAt: new Date(),
  };
}

// ---------------------------------------------------------------- patient submission

const RETAKE = { national_id_front: 'idDocument', national_id_back: 'idBackDocument', profile_photo: 'selfie' };

/**
 * Before the submission transaction (the checks are slow): make sure the three photos were checked, check any
 * that were uploaded before the checks existed, and refuse what the card says differently from the profile.
 * Results are saved on the documents; the transaction then only reads them (submissionAi).
 */
async function prepareSubmission(userId, { idDocumentId, idBackDocumentId, selfieDocumentId }, options = {}) {
  if (!active()) return;
  const { UserDocument } = require('../models/UserDocument');
  const PatientProfile = require('../models/PatientProfile');
  const scope = identityScope(userId);
  const find = (id) => (id ? UserDocument.findOne({ ...scope, _id: id }).lean() : null);
  const [profile, idDoc, backDoc, selfieDoc] = await Promise.all([
    PatientProfile.findOne({ userId }).select('fullName dateOfBirth gender').lean(),
    find(idDocumentId), find(idBackDocumentId), find(selfieDocumentId),
  ]);
  // Missing or wrong documents: the submission itself answers with the usual errors.
  if (!profile || !idDoc || !selfieDoc || idDoc.documentType !== 'national_id_front' || selfieDoc.documentType !== 'profile_photo') return;
  if (idBackDocumentId && (!backDoc || backDoc.documentType !== 'national_id_back')) return;

  for (const doc of [idDoc, backDoc].filter(Boolean)) {
    if (PASSED(doc.identityPreflight)) continue;
    const buffer = Buffer.from(await download(doc, options), 'base64');
    let checked;
    try {
      checked = await checkIdPhoto({ buffer, mimetype: doc.mimeType }, doc.documentType, options);
    } catch (error) {
      if (error.code === 'IDENTITY_DOCUMENT_REJECTED') error.retake = RETAKE[doc.documentType];
      throw error;
    }
    await UserDocument.updateOne({ _id: doc._id, evidenceSha256: doc.evidenceSha256 }, { $set: { identityPreflight: checked.identityPreflight, ...(checked.cardRead ? { cardRead: checked.cardRead } : {}) } });
    doc.identityPreflight = checked.identityPreflight;
    if (checked.cardRead) doc.cardRead = checked.cardRead;
  }

  if (!bound(selfieDoc.identityCheck, idDoc, backDoc, profile)) {
    const selfie = Buffer.from(await download(selfieDoc, options), 'base64');
    let check;
    try {
      check = await checkSelfie(userId, { buffer: selfie }, { ...options, evidence: { front: idDoc, back: backDoc, profile } });
    } catch (error) {
      if (error.code === 'SELFIE_REJECTED') error.retake = 'selfie';
      throw error;
    }
    if (check) await UserDocument.updateOne({ _id: selfieDoc._id, evidenceSha256: selfieDoc.evidenceSha256 }, { $set: { identityCheck: check } });
  }

  // What the card says, read reliably (one valid date, an agreed gender), against what the patient entered.
  const card = idDoc.cardRead || {};
  const cardBirth = isoDay(card.birthDate);
  if (cardBirth && profile.dateOfBirth && !sameDay(cardBirth, profile.dateOfBirth)) {
    throw refused('VERIFICATION_REJECTED', 'Your date of birth does not match your ID card.', ['birth_mismatch'], { retake: 'profile', cardBirthDate: cardBirth });
  }
  if (card.gender && profile.gender && card.gender !== profile.gender) {
    throw refused('VERIFICATION_REJECTED', 'Your gender does not match your ID card.', ['gender_mismatch'], { retake: 'profile', cardGender: card.gender });
  }
  const expiry = backDoc?.cardRead?.cardExpiresAt || card.cardExpiresAt;
  if (expiry && new Date(expiry).getTime() < today().getTime()) {
    throw refused('VERIFICATION_REJECTED', 'This ID card has expired. Use a valid card.', ['card_expired'], { retake: backDoc?.cardRead?.cardExpiresAt ? 'idBackDocument' : 'idDocument' });
  }
}

/**
 * Inside the submission transaction: the face-check result to store with the submission, so staff see it at once.
 * Returns undefined when checks are off (the older opt-in advisory applies then).
 */
function submissionAi({ profile, idDoc, backDoc, selfieDoc }, now = new Date()) {
  if (!active()) return undefined;
  const check = selfieDoc.identityCheck;
  const photosChecked = [idDoc, backDoc].filter(Boolean).every((doc) => PASSED(doc.identityPreflight));
  if (!photosChecked || !bound(check, idDoc, backDoc, profile)) {
    if (!required()) return undefined;
    throw httpError(409, 'Your photos changed while sending. Please send again.', 'VERIFICATION_CHANGED');
  }
  return {
    state: 'completed',
    consentVersion: contract.VERSION,
    consentAt: now,
    attempts: 1,
    finishedAt: now,
    result: { version: check.version, recommendation: check.recommendation, checks: check.checks },
  };
}

// ---------------------------------------------------------------- provider documents

const labelsOf = (rule) => [...new Set([rule.label, rule.labelAr].filter((s) => typeof s === 'string' && s.trim()).map((s) => s.trim().slice(0, 200)))].slice(0, 2);
const candidateOf = (rule) => ({ key: rule.documentType, labels: labelsOf(rule) });
const validKey = (key) => /^[a-z0-9][a-z0-9_]{1,59}$/.test(key || '');

/**
 * A professional document (license, degree, syndicate card, a service's document...).
 * rules: the requirement slots it could belong to (its own included). Returns the documentCheck to keep.
 */
async function checkProviderDocument(file, { target, rules = [], fullName = '' }, options = {}) {
  const candidates = [];
  for (const rule of [target, ...rules]) {
    if (!rule || !validKey(rule.documentType) || candidates.some((c) => c.key === rule.documentType)) continue;
    const candidate = candidateOf(rule);
    if (candidate.labels.length) candidates.push(candidate);
    if (candidates.length >= 60) break;
  }
  if (!candidates.length) candidates.push({ key: validKey(target.documentType) ? target.documentType : 'document', labels: ['Document'] });
  const result = await preflight.analyzeDocument(file, { candidates, fullName }, options);
  // No text at all and the photo fails too: most likely not a document (a person, a landscape...), not a focus problem
  if (result.quality === 'review' && result.ocr === 'review') {
    throw refused('DOCUMENT_REJECTED', 'No document text was found in this file.', ['not_document']);
  }
  if (result.quality === 'review') throw refused('DOCUMENT_REJECTED', 'This document needs a clearer photo or scan.', result.issues?.length ? result.issues : ['unreadable']);
  if (result.ocr === 'review') throw refused('DOCUMENT_REJECTED', 'The text on this document could not be read. Upload a clear copy.', ['unreadable']);
  needAnswer(PASSED(result));
  if (!PASSED(result)) return undefined;
  if (result.suggestedKey && result.suggestedKey !== target.documentType) {
    const detected = rules.find((rule) => rule.documentType === result.suggestedKey);
    throw refused('DOCUMENT_REJECTED', 'This looks like a different document.', ['wrong_document'], {
      detectedDocument: detected ? { key: detected.documentType, label: detected.label || null, labelAr: detected.labelAr || null } : null,
    });
  }
  const expiresAt = result.fields?.expiresAt;
  if (expiresAt && new Date(`${expiresAt}T00:00:00Z`).getTime() < today().getTime()) {
    throw refused('DOCUMENT_REJECTED', 'This document has expired.', ['expired']);
  }
  return {
    quality: result.quality,
    ocr: result.ocr,
    nameMatch: result.nameMatch,
    matchedType: result.suggestedKey === target.documentType ? target.documentType : null,
    ...(result.fields?.documentNumber ? { documentNumberRead: true } : {}),
    ...(expiresAt ? { expiresAtRead: new Date(`${expiresAt}T00:00:00Z`) } : {}),
    assessedAt: new Date(),
  };
}

module.exports = {
  required,
  active,
  manualAfter,
  unavailableError,
  checkIdPhoto,
  checkSelfie,
  selfieFindings,
  bound,
  prepareSubmission,
  submissionAi,
  checkProviderDocument,
  sameDay,
  SELFIE_ISSUES,
  FACE_REASONS,
};
