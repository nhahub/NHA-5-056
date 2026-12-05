// Arabic names shown to providers and patients (notifications, required-documents checklist).
// Keys are the enum values of SCHEMA.md section 3.

const DOCUMENT_LABELS = {
  national_id: 'بطاقة الرقم القومي',
  degree: 'شهادة التخرج',
  internship: 'شهادة الامتياز',
  license: 'ترخيص مزاولة المهنة',
  syndicate_card: 'كارنيه النقابة',
  bls: 'شهادة BLS',
  experience: 'شهادة الخبرة',
  certificate: 'شهادة',
  other: 'مستند آخر',
};

exports.DOCUMENT_LABELS = DOCUMENT_LABELS;
exports.documentLabel = (type) => DOCUMENT_LABELS[type] || type;
