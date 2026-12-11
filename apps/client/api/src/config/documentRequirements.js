/**
 * Document Requirements Configuration
 * Distinguishes legally mandatory documents from TabibiGo internal verification requirements.
 * Egyptian Healthcare Practice Context:
 * - Nurses: Regulated under Ministry of Health and Population (MOHP) License & Egyptian Syndicate of Nursing.
 * - Physical Therapists: Regulated under MOHP License (General Administration of Medical Licensing) & General Syndicate of Physical Therapy.
 * - Both professions require identity verification (National ID) and clinical safety certification (BLS) under TabibiGo platform verification policy.
 */

const REQUIREMENT_CATEGORIES = {
  LEGAL_MANDATORY: "legal_mandatory",     // Required by law to practice profession in Egypt
  PLATFORM_POLICY: "platform_policy"      // Required by TabibiGo verification and quality assurance policy
};

// A patient's identity check is what the admin reviews (Admin API, patient verifications): a photo of the national
// ID and a selfie. Nothing else is asked of a patient.
const PATIENT_DOCUMENTS_CONFIG = [
  {
    type: "national_id_front",
    label: "National ID photo",
    labelAr: "صورة البطاقة",
    category: REQUIREMENT_CATEGORIES.PLATFORM_POLICY,
    required: true,
    allowMultiple: false,
    allowedMime: ["image/jpeg", "image/png", "image/webp", "application/pdf"],
    description: "A clear photo of the front of your national ID, all four corners showing."
  },
  {
    type: "profile_photo",
    label: "Selfie",
    labelAr: "صورة السيلفي",
    category: REQUIREMENT_CATEGORIES.PLATFORM_POLICY,
    required: true,
    allowMultiple: false,
    allowedMime: ["image/jpeg", "image/png", "image/webp"],
    description: "A clear, recent photo of your face, so the admin can match it with your ID."
  }
];

// The DEFAULT documents of a provider type that has no saved list in the admin yet (Provider types).
// CONTRACT: the same keys, names (labelAr / label), required flags and order as
// apps/admin/api/src/constants/documentRequirements.js — the admin reviews exactly what the provider uploads.
const IMAGES_AND_PDF = ["image/jpeg", "image/png", "image/webp", "application/pdf"];
const rule = (type, labelAr, label, extra) => ({
  type,
  labelAr,
  label,
  allowMultiple: false,
  allowedMime: IMAGES_AND_PDF,
  ...extra
});
const NATIONAL_ID_RULES = [
  rule("national_id_front", "بطاقة الرقم القومي (وش)", "National ID - front", {
    legacyType: "national_id_front", category: REQUIREMENT_CATEGORIES.PLATFORM_POLICY, authority: "Civil Registry of Egypt", required: true,
    description: "Valid Egyptian National ID front side for identity verification."
  }),
  rule("national_id_back", "بطاقة الرقم القومي (ضهر)", "National ID - back", {
    legacyType: "national_id_back", category: REQUIREMENT_CATEGORIES.PLATFORM_POLICY, authority: "Civil Registry of Egypt", required: true,
    description: "Valid Egyptian National ID back side."
  })
];
const BLS_RULE = (description) => rule("bls_certificate", "شهادة BLS", "BLS certificate", {
  legacyType: "bls_certificate", category: REQUIREMENT_CATEGORIES.PLATFORM_POLICY,
  authority: "Accredited Provider (e.g. AHA, ERC, Egyptian Resuscitation Council)", required: true, description
});
const EXPERIENCE_RULE = (authority, description) => rule("experience_certificate", "شهادات الخبرة", "Experience certificates", {
  category: REQUIREMENT_CATEGORIES.PLATFORM_POLICY, authority, required: false, allowMultiple: true, description
});
const TRAINING_RULE = (authority, description) => rule("additional_training_certificate", "شهادات تدريب إضافية", "Additional training certificates", {
  category: REQUIREMENT_CATEGORIES.PLATFORM_POLICY, authority, required: false, allowMultiple: true, description
});

const PROFESSION_DOCUMENT_CONFIGS = {
  "Nurse": [
    ...NATIONAL_ID_RULES,
    rule("nursing_graduation_certificate", "شهادة التخرج (تمريض)", "Nursing graduation certificate", {
      legacyType: "graduation_certificate", category: REQUIREMENT_CATEGORIES.LEGAL_MANDATORY,
      authority: "Accredited University / Technical Institute of Nursing", required: true,
      description: "Official Bachelor of Nursing or Nursing Institute graduation certificate according to professional qualification."
    }),
    rule("nursing_practice_license", "ترخيص مزاولة مهنة التمريض", "Nursing practice license", {
      legacyType: "professional_license", category: REQUIREMENT_CATEGORIES.LEGAL_MANDATORY,
      authority: "Egyptian Ministry of Health and Population (MOHP)", required: true,
      description: "MOHP License to practice nursing in the Arab Republic of Egypt."
    }),
    rule("nursing_syndicate_card", "كارنيه نقابة التمريض", "Nursing syndicate card", {
      legacyType: "syndicate_card", category: REQUIREMENT_CATEGORIES.LEGAL_MANDATORY,
      authority: "Egyptian Syndicate of Nursing", required: true,
      description: "Valid membership card or official membership evidence from the Egyptian Nursing Syndicate, where applicable."
    }),
    rule("nursing_internship_certificate", "شهادة الامتياز / التدريب", "Internship certificate", {
      legacyType: "internship_certificate", category: REQUIREMENT_CATEGORIES.LEGAL_MANDATORY,
      authority: "Accredited Hospital / Faculty of Nursing", required: false,
      description: "Internship or clinical training completion certificate according to qualification pathway."
    }),
    BLS_RULE("Valid BLS/CPR certification as required by TabibiGo verification policy."),
    EXPERIENCE_RULE("Employing Hospitals / Medical Centers", "Work experience and previous clinical employment certificates (multiple files supported)."),
    TRAINING_RULE("Accredited Medical Training Entities", "Specialized nursing training, infection control, ICU, pediatric or course certificates (multiple files supported).")
  ],

  "Physical Therapist": [
    ...NATIONAL_ID_RULES,
    rule("pt_graduation_certificate", "شهادة بكالوريوس العلاج الطبيعي", "Physical therapy degree", {
      legacyType: "graduation_certificate", category: REQUIREMENT_CATEGORIES.LEGAL_MANDATORY,
      authority: "Accredited Faculty of Physical Therapy", required: true,
      description: "Official Bachelor of Physical Therapy degree certificate."
    }),
    rule("pt_internship_certificate", "شهادة الامتياز", "Internship certificate", {
      legacyType: "internship_certificate", category: REQUIREMENT_CATEGORIES.LEGAL_MANDATORY,
      authority: "University Hospitals / Ministry of Health Hospitals", required: true,
      description: "Official certificate of completing the mandatory physical therapy internship year."
    }),
    rule("pt_practice_license", "ترخيص مزاولة المهنة", "Practice license", {
      legacyType: "professional_license", category: REQUIREMENT_CATEGORIES.LEGAL_MANDATORY,
      authority: "Egyptian Ministry of Health and Population (MOHP)", required: true,
      description: "MOHP License to practice physical therapy in Egypt."
    }),
    rule("pt_syndicate_card", "كارنيه نقابة العلاج الطبيعي", "Syndicate card", {
      legacyType: "syndicate_card", category: REQUIREMENT_CATEGORIES.LEGAL_MANDATORY,
      authority: "General Syndicate of Physical Therapy", required: true,
      description: "Valid syndicate card or proof of registration from the General Syndicate of Physical Therapy."
    }),
    BLS_RULE("Valid BLS certification according to TabibiGo verification policy."),
    EXPERIENCE_RULE("Physical Therapy Centers / Hospitals", "Work experience and clinical rehabilitation center certificates (multiple files supported)."),
    rule("postgraduate_specialization_certificate", "شهادات الدراسات العليا والتخصص", "Postgraduate certificates", {
      category: REQUIREMENT_CATEGORIES.PLATFORM_POLICY, authority: "Accredited Universities / Professional Boards",
      required: false, allowMultiple: true,
      description: "Diplomas, Master's degrees, or clinical specialization credentials (multiple files supported)."
    }),
    TRAINING_RULE("Accredited PT Training Providers", "Dry needling, manual therapy, sports rehabilitation, or pediatric therapy courses (multiple files supported).")
  ]
};

// Names of the v2 document types, for a provider type that only has requiredDocumentTypes (same as the admin's)
const DOCUMENT_TYPE_NAMES = {
  national_id: ["بطاقة الرقم القومي", "National ID"],
  degree: ["شهادة التخرج", "Graduation certificate"],
  internship: ["شهادة الامتياز", "Internship certificate"],
  license: ["ترخيص مزاولة المهنة", "Practice license"],
  syndicate_card: ["كارنيه النقابة", "Syndicate card"],
  bls: ["شهادة BLS", "BLS certificate"],
  experience: ["شهادة الخبرة", "Experience certificate"],
  certificate: ["شهادة", "Certificate"],
  other: ["مستند آخر", "Other document"]
};

// Flatten all valid document type names for Mongoose schema validation
const ALL_DOCUMENT_TYPES = [
  ...PATIENT_DOCUMENTS_CONFIG.map((d) => d.type),
  // identity (providers) and the older patient uploads
  "national_id_back",
  "proof_of_address",
  // General/legacy types
  "graduation_certificate",
  "professional_license",
  "syndicate_card",
  "bls_certificate",
  "internship_certificate",
  // Nurse specific types
  "nursing_graduation_certificate",
  "nursing_practice_license",
  "nursing_syndicate_card",
  "nursing_internship_certificate",
  // Physical Therapist specific types
  "pt_graduation_certificate",
  "pt_internship_certificate",
  "pt_practice_license",
  "pt_syndicate_card",
  // Multi-file types
  "experience_certificate",
  "postgraduate_specialization_certificate",
  "additional_training_certificate"
];

module.exports = {
  REQUIREMENT_CATEGORIES,
  PATIENT_DOCUMENTS_CONFIG,
  PROFESSION_DOCUMENT_CONFIGS,
  DOCUMENT_TYPE_NAMES,
  ALL_DOCUMENT_TYPES
};
