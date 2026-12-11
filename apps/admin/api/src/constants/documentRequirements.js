// The verification documents of a provider type, as BOTH apps see them.
//
// Source of truth: professions.documentRequirements (edited in the admin, Provider types). A provider type that has
// no saved list yet (a v2 row, before `npm run migrate:v3`) uses the DEFAULT list below, so the admin's checklist and
// the provider's upload screen always name the same documents with the same keys.
//
// CONTRACT: apps/client/api/src/config/documentRequirements.js and services/documentRules.service.js hold the same
// lists, the same keys, names, required flags and order. Change both together.
const DEFAULT_FORMATS = ['pdf', 'jpg', 'jpeg', 'png'];

const DOC = (key, nameAr, nameEn, legacyType, required = true) => ({ key, nameAr, nameEn, legacyType, required });

const NATIONAL_ID = [
  DOC('national_id_front', 'بطاقة الرقم القومي (وش)', 'National ID - front', 'national_id'),
  DOC('national_id_back', 'بطاقة الرقم القومي (ضهر)', 'National ID - back', 'national_id'),
];

const DEFAULT_REQUIREMENTS = {
  nurse: [
    ...NATIONAL_ID,
    DOC('nursing_graduation_certificate', 'شهادة التخرج (تمريض)', 'Nursing graduation certificate', 'degree'),
    DOC('nursing_practice_license', 'ترخيص مزاولة مهنة التمريض', 'Nursing practice license', 'license'),
    DOC('nursing_syndicate_card', 'كارنيه نقابة التمريض', 'Nursing syndicate card', 'syndicate_card'),
    DOC('nursing_internship_certificate', 'شهادة الامتياز / التدريب', 'Internship certificate', 'internship', false),
    DOC('bls_certificate', 'شهادة BLS', 'BLS certificate', 'bls'),
    DOC('experience_certificate', 'شهادات الخبرة', 'Experience certificates', 'experience', false),
    DOC('additional_training_certificate', 'شهادات تدريب إضافية', 'Additional training certificates', 'certificate', false),
  ],
  physiotherapist: [
    ...NATIONAL_ID,
    DOC('pt_graduation_certificate', 'شهادة بكالوريوس العلاج الطبيعي', 'Physical therapy degree', 'degree'),
    DOC('pt_internship_certificate', 'شهادة الامتياز', 'Internship certificate', 'internship'),
    DOC('pt_practice_license', 'ترخيص مزاولة المهنة', 'Practice license', 'license'),
    DOC('pt_syndicate_card', 'كارنيه نقابة العلاج الطبيعي', 'Syndicate card', 'syndicate_card'),
    DOC('bls_certificate', 'شهادة BLS', 'BLS certificate', 'bls'),
    DOC('experience_certificate', 'شهادات الخبرة', 'Experience certificates', 'experience', false),
    DOC('postgraduate_specialization_certificate', 'شهادات الدراسات العليا والتخصص', 'Postgraduate certificates', 'certificate', false),
    DOC('additional_training_certificate', 'شهادات تدريب إضافية', 'Additional training certificates', 'certificate', false),
  ],
};

// Names of the v2 document types, for a provider type that only has requiredDocumentTypes
const TYPE_NAMES = {
  national_id: ['بطاقة الرقم القومي', 'National ID'],
  degree: ['شهادة التخرج', 'Graduation certificate'],
  internship: ['شهادة الامتياز', 'Internship certificate'],
  license: ['ترخيص مزاولة المهنة', 'Practice license'],
  syndicate_card: ['كارنيه النقابة', 'Syndicate card'],
  bls: ['شهادة BLS', 'BLS certificate'],
  experience: ['شهادة الخبرة', 'Experience certificate'],
  certificate: ['شهادة', 'Certificate'],
  other: ['مستند آخر', 'Other document'],
};

// Which default list a provider type gets: its code, else its English name, else its v2 requiredDocumentTypes
const defaultListFor = (profession) => {
  const code = profession?.code || '';
  const name = `${profession?.nameEn || ''} ${profession?.name || ''}`;
  const list =
    DEFAULT_REQUIREMENTS[code] ||
    (/nurs/i.test(name) ? DEFAULT_REQUIREMENTS.nurse : null) ||
    (/physio|physical/i.test(name) ? DEFAULT_REQUIREMENTS.physiotherapist : null);
  if (list) return list;
  const types = profession?.requiredDocumentTypes?.length ? profession.requiredDocumentTypes : ['national_id'];
  return types.map((type) => DOC(type, ...(TYPE_NAMES[type] || [type, type]), type));
};

/** The default requirements of a provider type, in the saved shape (formats, size, order). */
const defaultDocumentRequirements = (profession) =>
  defaultListFor(profession).map((doc, index) => ({
    ...doc,
    acceptedFormats: [...DEFAULT_FORMATS],
    maxSizeMb: 5,
    expiryRequired: false,
    displayOrder: index,
  }));

/**
 * What a provider of this type uploads, in order: the saved list, or the default one.
 * @returns {{ source: 'configured' | 'default', requirements: object[] }}
 */
const effectiveDocumentRequirements = (profession) => {
  const saved = profession?.documentRequirements;
  if (Array.isArray(saved) && saved.length) {
    return { source: 'configured', requirements: [...saved].sort((a, b) => (a.displayOrder || 0) - (b.displayOrder || 0)) };
  }
  return { source: 'default', requirements: profession ? defaultDocumentRequirements(profession) : [] };
};

module.exports = {
  DEFAULT_DOCUMENT_FORMATS: DEFAULT_FORMATS,
  DEFAULT_DOCUMENT_REQUIREMENTS: DEFAULT_REQUIREMENTS,
  DOCUMENT_TYPE_NAMES: TYPE_NAMES,
  defaultDocumentRequirements,
  effectiveDocumentRequirements,
};
