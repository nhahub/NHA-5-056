// The review state of a provider application, COMPUTED from its documents and interviews, never stored (Step 10, v3):
//   requiredDocuments  one line per required document of the provider type, with its state
//   verification       registration stages: identity, license, experience, interview (verified, pending, rejected, or not_required)
//   blockers           every reason the application cannot be approved yet (empty = it can be)
//   interviewRequired  whether the provider type asks for the general interview
//   interviewPassed    whether the provider has completed and passed the general interview
// v3: the documents come from the provider type's documentRequirements (v2 types without them fall back to
// requiredDocumentTypes), the interview can be switched off per provider type, and practical/skills assessments
// belong strictly to per-service qualification after general provider approval.
// Limit: checking documents with the issuing bodies (Ministry of Health, syndicates) and calling previous workplaces
// is done BY HAND by the admin. The system only records each document decision, and the call result goes in the
// interview notes (staff only: never sent to the provider, never written to the audit log).
const mongoose = require('mongoose');
const Profession = require('../models/professionModel');
const ProviderDocument = require('../models/providerDocumentModel');
const Interview = require('../models/interviewModel');
const { documentLabel, effectiveDocumentRequirements } = require('../constants');

// Each stage and the v2 document types it looks at. A v3 requirement counts for the stage of its legacyType;
// one without a legacyType is a professional document (license stage).
const STAGES = {
  identity: ['national_id'],
  license: ['degree', 'internship', 'license', 'syndicate_card', 'bls'],
  experience: ['experience'],
};
const stageOf = (requirement) => {
  const type = requirement.legacyType;
  if (!type) return 'license';
  return Object.keys(STAGES).find((stage) => STAGES[stage].includes(type)) || 'license';
};

// The document requirements of a provider type: the saved documentRequirements, or the default list of that type
// (constants/documentRequirements.js) - the same list the provider sees in the Client app
exports.requirementsOf = (profession) => {
  if (!profession) return [];
  return effectiveDocumentRequirements(profession).requirements.map((item) => ({
    key: item.key,
    label: item.nameAr || documentLabel(item.key),
    labelEn: item.nameEn || item.key,
    legacyType: item.legacyType || null,
    required: item.required !== false,
  }));
};

// A requirement whose key IS a v2 type (a provider type that only has requiredDocumentTypes) is met by any document
// of that type, whatever its own key: the Client writes the v2 type in documentType and its exact key in requirementKey
const V2_TYPES = new Set(['national_id', 'degree', 'internship', 'license', 'syndicate_card', 'bls', 'experience', 'certificate', 'other']);

// The documents uploaded for one requirement: the exact key (v3), or the v2 type it replaces
const documentsFor = (documents, requirement) =>
  documents.filter((doc) => {
    if (doc.requirementKey === requirement.key) return true;
    if (V2_TYPES.has(requirement.key) && doc.documentType === requirement.key) return true;
    return !doc.requirementKey && (doc.documentType === requirement.key || (requirement.legacyType && doc.documentType === requirement.legacyType));
  });

// approved: one is approved; pending: none approved and one pending; rejected: all rejected; missing: none
const stateOf = (docs) => {
  if (docs.some((doc) => doc.status === 'approved')) return 'approved';
  if (docs.some((doc) => doc.status === 'pending')) return 'pending';
  return docs.length ? 'rejected' : 'missing';
};

// profession: the provider type or null; documents, interviews: of this application only
exports.reviewOf = ({ profession, documents, interviews }) => {
  const requirements = exports.requirementsOf(profession);
  const interviewRequired = profession?.verification?.interviewRequired !== false;
  const documentReviewRequired = profession?.verification?.documentReviewRequired !== false;

  const requiredDocuments = requirements
    .filter((item) => item.required)
    .map((item) => ({
      documentType: item.key,
      label: item.label,
      labelEn: item.labelEn,
      state: stateOf(documentsFor(documents, item)),
    }));

  const interviewPassed = interviews.some((item) => item.status === 'completed' && item.result === 'passed');
  const interviewFailed = !interviewPassed && interviews.some((item) => item.status === 'completed' && item.result === 'failed');
  const verification = {};
  for (const stage of Object.keys(STAGES)) {
    const states = requirements
      .filter((item) => item.required && stageOf(item) === stage)
      .map((item) => stateOf(documentsFor(documents, item)));
    if (states.every((state) => state === 'approved')) verification[stage] = 'verified';
    else if (states.includes('rejected')) verification[stage] = 'rejected';
    else verification[stage] = 'pending';
  }
  verification.interview = !interviewRequired
    ? 'not_required'
    : interviewPassed
      ? 'verified'
      : interviewFailed
        ? 'rejected'
        : 'pending';

  const blockers = [];
  // Decision of this editor: without a known provider type nothing tells which documents are needed
  if (!profession) blockers.push('profession_missing');
  requiredDocuments
    .filter((item) => item.state === 'missing' || item.state === 'rejected')
    .forEach((item) => blockers.push(`document_missing:${item.documentType}`));
  // Any pending document must be decided, required or not, unless the provider type does not review documents
  if (documentReviewRequired) {
    const pendingKeys = documents.filter((doc) => doc.status === 'pending').map((doc) => doc.requirementKey || doc.documentType);
    [...new Set(pendingKeys)].forEach((key) => blockers.push(`document_pending:${key}`));
  }
  if (interviewRequired && !interviewPassed) blockers.push('interview_not_passed');

  return { requiredDocuments, verification, blockers, interviewRequired, interviewPassed };
};

// Loads everything reviewOf needs for MANY applications at once: one query per collection, never one per row.
// Returns { reviews: Map(application id -> { requiredDocuments, verification, blockers, interviewRequired, interviewPassed }),
//           professions: Map(id -> profession) }
exports.reviewsFor = async (applications, session = null) => {
  const appIds = applications.map((app) => app._id);
  const professionIds = [...new Set(applications.map((app) => app.professionId).filter(Boolean).map(String))];
  const inApps = { applicationId: mongoose.trusted({ $in: appIds }) };

  const q = [
    Profession.find({ _id: mongoose.trusted({ $in: professionIds }) }),
    ProviderDocument.find({ ...inApps, serviceAccessId: null, isActiveVersion: mongoose.trusted({ $ne: false }) }).select('applicationId documentType requirementKey status'),
    Interview.find(inApps).select('applicationId status result'),
  ];
  // Mongo transactions must not execute parallel operations on one session.
  let professions, documents, interviews;
  if (session) {
    professions = await q[0].session(session).lean();
    documents = await q[1].session(session).lean();
    interviews = await q[2].session(session).lean();
  } else {
    [professions, documents, interviews] = await Promise.all(q.map(query => query.lean()));
  }

  const byId = new Map(professions.map((p) => [String(p._id), p]));
  const of = (list, appId) => list.filter((item) => String(item.applicationId) === String(appId));
  const reviews = new Map();
  for (const app of applications) {
    reviews.set(
      String(app._id),
      exports.reviewOf({
        profession: byId.get(String(app.professionId)) || null,
        documents: of(documents, app._id),
        interviews: of(interviews, app._id),
      })
    );
  }
  return { reviews, professions: byId };
};
