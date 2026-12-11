// What a patient can tell the platform about the care they need, and how that need meets the catalog.
//
// CARE_NEEDS is a vocabulary, not a list of recommendations: every need names the provider types that deliver it
// (matched against the profession of real services and providers) and the words services use for it (matched
// against the real names and descriptions the admin wrote). A service that lists `careNeeds` itself wins over both.
// The Admin API keeps the same list in src/constants/careNeeds.js (codes and names must stay identical).

const CARE_NEEDS = Object.freeze([
  {
    code: "wound_care",
    nameAr: "غيار على الجروح",
    nameEn: "Wound care",
    professions: ["nurse"],
    keywords: { ar: ["جرح", "جروح", "غيار", "حروق", "قرحة", "قرح"], en: ["wound", "dressing", "burn", "ulcer"] }
  },
  {
    code: "injections_iv",
    nameAr: "حقن وكانيولا ومحاليل",
    nameEn: "Injections, cannula and IV",
    professions: ["nurse"],
    keywords: { ar: ["حقن", "حقنه", "كانيولا", "محلول", "محاليل", "وريد"], en: ["injection", "cannula", "drip", "intravenous", "infusion", "iv"] }
  },
  {
    code: "vital_signs",
    nameAr: "قياس الضغط والسكر والعلامات الحيوية",
    nameEn: "Blood pressure, sugar and vital signs",
    professions: ["nurse"],
    keywords: { ar: ["ضغط", "سكر", "علامات حيويه", "قياس"], en: ["vital", "blood pressure", "glucose", "sugar", "monitoring"] }
  },
  {
    code: "elderly_care",
    nameAr: "رعاية كبار السن",
    nameEn: "Elderly care",
    professions: ["nurse"],
    keywords: { ar: ["كبار السن", "مسن", "مسنين", "رعايه منزليه", "مرافق"], en: ["elderly", "senior", "geriatric", "companion", "home care"] }
  },
  {
    code: "post_surgery",
    nameAr: "رعاية بعد العمليات",
    nameEn: "After-surgery care",
    professions: ["nurse", "physiotherapist"],
    keywords: { ar: ["بعد العمليه", "بعد العمليات", "جراحه", "عمليه"], en: ["post-op", "post op", "after surgery", "surgical", "post-surgery"] }
  },
  {
    code: "catheter_tubes",
    nameAr: "قسطرة وأنابيب تغذية",
    nameEn: "Catheter and feeding tubes",
    professions: ["nurse"],
    keywords: { ar: ["قسطره", "رايل", "انبوب", "تغذيه"], en: ["catheter", "feeding tube", "ryle", "ng tube"] }
  },
  {
    code: "chronic_followup",
    nameAr: "متابعة مرض مزمن",
    nameEn: "Chronic condition follow-up",
    professions: ["nurse"],
    keywords: { ar: ["مزمن", "سكري", "قلب", "متابعه"], en: ["chronic", "diabetes", "hypertension", "heart", "follow-up"] }
  },
  {
    code: "physiotherapy",
    nameAr: "علاج طبيعي وتأهيل",
    nameEn: "Physiotherapy and rehab",
    professions: ["physiotherapist"],
    keywords: { ar: ["علاج طبيعي", "تاهيل", "عضلات", "مفاصل", "ظهر", "رقبه", "خشونه"], en: ["physio", "rehab", "rehabilitation", "muscle", "joint", "back pain", "neck"] }
  },
  {
    code: "neuro_rehab",
    nameAr: "تأهيل بعد الجلطة والأعصاب",
    nameEn: "Stroke and nerve rehab",
    professions: ["physiotherapist"],
    keywords: { ar: ["جلطه", "شلل", "اعصاب", "عصبي"], en: ["stroke", "neuro", "paralysis", "nerve"] }
  },
  {
    code: "mobility_support",
    nameAr: "مساعدة في الحركة",
    nameEn: "Help with moving",
    professions: ["physiotherapist", "nurse"],
    keywords: { ar: ["حركه", "مشي", "كرسي متحرك", "طريح"], en: ["mobility", "walking", "wheelchair", "bedridden", "bed-bound"] }
  },
  {
    code: "medication_management",
    nameAr: "تنظيم الأدوية",
    nameEn: "Medication management",
    professions: ["nurse"],
    keywords: { ar: ["ادويه", "دواء", "جرعات"], en: ["medication", "medicine", "dose", "doses"] }
  },
  {
    code: "mother_baby",
    nameAr: "رعاية الأم والطفل",
    nameEn: "Mother and baby care",
    professions: ["nurse"],
    keywords: { ar: ["ام", "طفل", "رضيع", "ولاده", "حديث الولاده"], en: ["mother", "baby", "newborn", "postpartum", "infant"] }
  }
]);

const CARE_NEED_CODES = Object.freeze(CARE_NEEDS.map((need) => need.code));

// How well the patient moves around; it changes what a visit needs, so providers on an active booking see it
const MOBILITY_LEVELS = Object.freeze(["independent", "needs_help", "wheelchair", "bedridden"]);

// The languages the apps speak
const LANGUAGES = Object.freeze(["ar", "en"]);

// The medical lists a patient can also answer with "none" (so an empty list still counts as answered)
const NONE_ANSWERS = Object.freeze(["allergies", "medications", "chronicDiseases", "surgeries"]);

module.exports = { CARE_NEEDS, CARE_NEED_CODES, MOBILITY_LEVELS, LANGUAGES, NONE_ANSWERS };
