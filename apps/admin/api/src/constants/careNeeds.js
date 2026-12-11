// The care needs a patient can pick in the Client app (Client API src/config/patientCare.js keeps the same codes and
// names, with the words it matches services by). The Admin only shows them.
const CARE_NEEDS = Object.freeze([
  { code: 'wound_care', nameAr: 'غيار على الجروح', nameEn: 'Wound care' },
  { code: 'injections_iv', nameAr: 'حقن وكانيولا ومحاليل', nameEn: 'Injections, cannula and IV' },
  { code: 'vital_signs', nameAr: 'قياس الضغط والسكر والعلامات الحيوية', nameEn: 'Blood pressure, sugar and vital signs' },
  { code: 'elderly_care', nameAr: 'رعاية كبار السن', nameEn: 'Elderly care' },
  { code: 'post_surgery', nameAr: 'رعاية بعد العمليات', nameEn: 'After-surgery care' },
  { code: 'catheter_tubes', nameAr: 'قسطرة وأنابيب تغذية', nameEn: 'Catheter and feeding tubes' },
  { code: 'chronic_followup', nameAr: 'متابعة مرض مزمن', nameEn: 'Chronic condition follow-up' },
  { code: 'physiotherapy', nameAr: 'علاج طبيعي وتأهيل', nameEn: 'Physiotherapy and rehab' },
  { code: 'neuro_rehab', nameAr: 'تأهيل بعد الجلطة والأعصاب', nameEn: 'Stroke and nerve rehab' },
  { code: 'mobility_support', nameAr: 'مساعدة في الحركة', nameEn: 'Help with moving' },
  { code: 'medication_management', nameAr: 'تنظيم الأدوية', nameEn: 'Medication management' },
  { code: 'mother_baby', nameAr: 'رعاية الأم والطفل', nameEn: 'Mother and baby care' },
]);

const MOBILITY_LEVELS = Object.freeze(['independent', 'needs_help', 'wheelchair', 'bedridden']);
const NONE_ANSWERS = Object.freeze(['allergies', 'medications', 'chronicDiseases', 'surgeries']);

module.exports = { CARE_NEEDS, MOBILITY_LEVELS, NONE_ANSWERS };
