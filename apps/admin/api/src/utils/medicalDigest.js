// The canonical medical content of a patient and its digest. A medical review stores the digest of what the admin
// read; the Client API computes the same digest from the same fields in the same order
// (Client API src/services/patientProfile.service.js → medicalContent), so a later edit by the patient outdates it.
const crypto = require('crypto');
const { NONE_ANSWERS } = require('../constants/careNeeds');

function medicalContent(info = {}) {
  return {
    careNeeds: info.careNeeds || [],
    conditions: info.conditions || [],
    chronicDiseases: info.chronicDiseases || [],
    currentProblems: info.currentProblems || '',
    specialCareNeeds: info.specialCareNeeds || '',
    surgeries: info.surgeries || [],
    allergies: info.allergies || [],
    medications: info.medications || [],
    mobility: { level: info.mobility?.level || null, notes: info.mobility?.notes || '' },
    notes: info.notes || '',
    none: Object.fromEntries(NONE_ANSWERS.map((key) => [key, info.none?.[key] === true])),
  };
}

const medicalDigest = (info) => crypto.createHash('sha256').update(JSON.stringify(medicalContent(info))).digest('hex');

module.exports = { medicalContent, medicalDigest };
