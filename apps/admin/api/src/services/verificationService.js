// The review state of a provider application, COMPUTED from its documents and interviews, never stored (Step 10, v3):
//   requiredDocuments  one line per required document of the provider type, with its state
//   verification       the four stages: identity, license, experience, skills (verified, pending or rejected)
//   blockers           every reason the application cannot be approved yet (empty = it can be)
//   interviewRequired  whether the provider type asks for the general interview (verification.interviewRequired)
// v3: the documents come from the provider type's documentRequirements (v2 types without them fall back to
// requiredDocumentTypes), the interview can be switched off per provider type, and the old general practical exam no
// longer counts: practical and online exams belong to each service application.
// Limit: checking documents with the issuing bodies (Ministry of Health, syndicates) and calling previous workplaces
// is done BY HAND by the admin. The system only records each document decision, and the call result goes in the
// interview notes (staff only: never sent to the provider, never written to the audit log).
const mongoose = require('mongoose');
const Profession = require('../models/professionModel');
const ProviderDocument = require('../models/providerDocumentModel');
const Interview = require('../models/interviewModel');
const ProviderServiceAccess = require('../models/providerServiceAccessModel');
const { documentLabel } = require('../constants');

// Each stage and the v2 document types it looks at. A v3 requirement counts for the stage of its legacyType;
// one without a legacyType is a professional document (license stage).
const STAGES = {
  identity: ['national_id'],
  license: ['degree', 'internship', 'license', 'syndicate_card'],
  experience: ['experience'],
  skills: ['bls'],
};
const stageOf = (requirement) => {
  const type = requirement.legacyType;
  if (!type) return 'license';
  return Object.keys(STAGES).find((stage) => STAGES[stage].includes(type)) || 'license';
};

const isOpen = (item) =>
  item.status === 'scheduled' || item.status === 'confirmed' || (item.status === 'completed' && item.result === 'pending');

// The document requirements of a provider type: v3 documentRequirements, or the v2 requiredDocumentTypes
exports.requirementsOf = (profession) => {
  if (!profession) return [];
  if (Array.isArray(profession.documentRequirements) && profession.documentRequirements.length) {
    return [...profession.documentRequirements]
      .sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0))
      .map((item) => ({
        key: item.key,
        label: item.nameAr || documentLabel(item.key),
        labelEn: item.nameEn || item.key,
        legacyType: item.legacyType || null,
        required: item.required !== false,
      }));
  }
  return (profession.requiredDocumentTypes || []).map((type) => ({
    key: type,
    label: documentLabel(type),
    labelEn: type,
    legacyType: type,
    required: true,
  }));
};

// The documents uploaded for one requirement: the exact key (v3), or the v2 type it replaces
const documentsFor = (documents, requirement) =>
  documents.filter((doc) =>
    doc.requirementKey
      ? doc.requirementKey === requirement.key
      : doc.documentType === requirement.key || (requirement.legacyType && doc.documentType === requirement.legacyType)
  );

// approved: one is approved; pending: none approved and one pending; rejected: all rejected; missing: none
const stateOf = (docs) => {
  if (docs.some((doc) => doc.status === 'approved')) return 'approved';
  if (docs.some((doc) => doc.status === 'pending')) return 'pending';
  return docs.length ? 'rejected' : 'missing';
};

// profession: the provider type or null; documents, interviews: of this application only; hasApprovedService: Boolean
exports.reviewOf = ({ profession, documents, interviews, hasApprovedService }) => {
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
  const extra = { identity: true, license: true, experience: interviewPassed || !interviewRequired, skills: hasApprovedService };
  const verification = {};
  for (const stage of Object.keys(STAGES)) {
    const states = requirements
      .filter((item) => item.required && stageOf(item) === stage)
      .map((item) => stateOf(documentsFor(documents, item)));
    if (states.every((state) => state === 'approved') && extra[stage]) verification[stage] = 'verified';
    else if (states.includes('rejected')) verification[stage] = 'rejected';
    else verification[stage] = 'pending';
  }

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
  if (interviews.some(isOpen)) blockers.push('assessment_open');

  return { requiredDocuments, verification, blockers, interviewRequired };
};

// Which of these providers have at least one approved service (the skills stage): one query for all of them.
// Returns a Set of provider ids (strings).
exports.providersWithApprovedService = async (providerIds) => {
  const ids = await ProviderServiceAccess.distinct('providerId', {
    providerId: mongoose.trusted({ $in: providerIds.filter(Boolean) }),
    status: 'approved',
  });
  return new Set(ids.map(String));
};

// Loads everything reviewOf needs for MANY applications at once: one query per collection, never one per row.
// Returns { reviews: Map(application id -> { requiredDocuments, verification, blockers, interviewRequired }),
//           professions: Map(id -> profession) }
exports.reviewsFor = async (applications) => {
  const appIds = applications.map((app) => app._id);
  const providerIds = applications.map((app) => app.providerId?._id || app.providerId);
  const professionIds = [...new Set(applications.map((app) => app.professionId).filter(Boolean).map(String))];
  const inApps = { applicationId: mongoose.trusted({ $in: appIds }) };

  const [professions, documents, interviews, withService] = await Promise.all([
    Profession.find({ _id: mongoose.trusted({ $in: professionIds }) }).lean(),
    ProviderDocument.find({ ...inApps, serviceAccessId: null, isActiveVersion: mongoose.trusted({ $ne: false }) }).select('applicationId documentType requirementKey status').lean(),
    Interview.find(inApps).select('applicationId status result').lean(),
    exports.providersWithApprovedService(providerIds),
  ]);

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
        hasApprovedService: withService.has(String(app.providerId?._id || app.providerId)),
      })
    );
  }
  return { reviews, professions: byId };
};
