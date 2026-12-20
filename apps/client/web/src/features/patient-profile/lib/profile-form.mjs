/**
 * Pure helpers for the patient profile screens: form values from the profile, client-side checks (the Client API
 * checks the same rules again), the request bodies, and where each completion item is edited.
 */

export const CARE_NEED_CODES = Object.freeze([
  'wound_care',
  'injections_iv',
  'vital_signs',
  'elderly_care',
  'post_surgery',
  'catheter_tubes',
  'chronic_followup',
  'physiotherapy',
  'neuro_rehab',
  'mobility_support',
  'medication_management',
  'mother_baby',
]);
export const MOBILITY_LEVELS = Object.freeze(['independent', 'needs_help', 'wheelchair', 'bedridden']);
export const MEDICAL_LISTS = Object.freeze(['conditions', 'chronicDiseases', 'surgeries', 'allergies', 'medications']);
export const NONE_LISTS = Object.freeze(['allergies', 'medications', 'chronicDiseases', 'surgeries']);
export const MINIMUM_AGE = 16;
export const LIST_LIMIT = 20;
export const LIST_ITEM_MAX = 80;
export const PHOTO_MAX_BYTES = 5 * 1024 * 1024;
export const PHOTO_TYPES = Object.freeze(['image/jpeg', 'image/png', 'image/webp']);

// Which section of the page edits each completion item (the anchors the header links to)
export const ITEM_SECTION = Object.freeze({
  photo: 'profile-photo',
  fullName: 'profile-personal',
  dateOfBirth: 'profile-personal',
  gender: 'profile-personal',
  preferredLanguage: 'profile-personal',
  contact: 'profile-personal',
  governorate: 'profile-address',
  area: 'profile-address',
  address: 'profile-address',
  emergencyContact: 'profile-emergency',
  careNeeds: 'profile-medical',
  medicalBackground: 'profile-medical',
});

const isoDate = (value) => {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10);
};

export function ageOn(dateText, now = new Date()) {
  const date = new Date(`${dateText}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return null;
  let age = now.getUTCFullYear() - date.getUTCFullYear();
  const months = now.getUTCMonth() - date.getUTCMonth();
  if (months < 0 || (months === 0 && now.getUTCDate() < date.getUTCDate())) age -= 1;
  return age;
}

// Egyptian mobile: 01[0125] + 8 digits, also written +20 / 0020 / Arabic digits
export function normalizeMobile(value) {
  const western = String(value || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g, (d) => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)));
  let digits = western.replace(/\D/g, '');
  if (digits.startsWith('0020')) digits = `0${digits.slice(4)}`;
  else if (digits.startsWith('20') && digits.length === 12) digits = `0${digits.slice(2)}`;
  return /^01[0125]\d{8}$/.test(digits) ? `+20${digits.slice(1)}` : null;
}

// ---------- personal, address, emergency ----------

export function personalValues(profile) {
  return {
    fullName: profile?.fullName || '',
    displayName: profile?.displayName || '',
    dateOfBirth: isoDate(profile?.dateOfBirth),
    gender: profile?.gender || '',
    preferredLanguage: profile?.preferredLanguage || '',
  };
}

export function addressValues(profile) {
  const location = profile?.location || {};
  return {
    governorate: location.governorate || '',
    area: location.area || location.city || '',
    street: location.street || '',
    building: location.building || '',
    floor: location.floor || '',
    apartment: location.apartment || '',
    landmark: location.landmark || '',
  };
}

export function emergencyValues(profile) {
  const contact = profile?.emergencyContact || {};
  return { name: contact.name || '', relation: contact.relation || '', phone: contact.phone || '' };
}

// Each check returns { field: errorKey } (the keys of patient.profile.errors)
export function checkPersonal(values, { locked = false, now = new Date() } = {}) {
  const errors = {};
  const name = values.fullName.trim();
  if (!locked) {
    if (!name) errors.fullName = 'required';
    else if (name.length < 2) errors.fullName = 'tooShort';
    else if (name.length > 80) errors.fullName = 'tooLong';
    if (values.dateOfBirth) {
      const age = ageOn(values.dateOfBirth, now);
      if (age === null || age > 120 || new Date(values.dateOfBirth) > now) errors.dateOfBirth = 'invalidDate';
      else if (age < MINIMUM_AGE) errors.dateOfBirth = 'underAge';
    }
  }
  // the display name is optional and never locked
  const display = (values.displayName ?? '').trim();
  if (display && display.length < 2) errors.displayName = 'tooShort';
  else if (display.length > 80) errors.displayName = 'tooLong';
  return errors;
}

export function checkAddress(values) {
  const errors = {};
  if (!values.governorate) errors.governorate = 'required';
  if (!values.area.trim()) errors.area = 'required';
  for (const [field, max] of [['area', 80], ['street', 160], ['building', 40], ['floor', 20], ['apartment', 20], ['landmark', 160]]) {
    if (values[field].trim().length > max) errors[field] = 'tooLong';
  }
  return errors;
}

export function checkEmergency(values, { ownPhone = null } = {}) {
  const errors = {};
  const name = values.name.trim();
  const phone = values.phone.trim();
  if (!name && !phone && !values.relation.trim()) return errors; // empty clears the contact
  if (!name) errors.name = 'pairRequired';
  else if (name.length < 2) errors.name = 'tooShort';
  else if (name.length > 80) errors.name = 'tooLong';
  if (values.relation.trim().length > 40) errors.relation = 'tooLong';
  if (!phone) errors.phone = 'pairRequired';
  else {
    const normalized = normalizeMobile(phone);
    if (!normalized) errors.phone = 'invalidPhone';
    else if (ownPhone && normalizeMobile(ownPhone) === normalized) errors.phone = 'ownPhone';
  }
  return errors;
}

// Only the fields that changed (the API keeps the others)
export function personalBody(values, initial, { locked = false } = {}) {
  const body = {};
  if (!locked && values.fullName.trim() !== initial.fullName.trim()) body.fullName = values.fullName.trim();
  if (!locked && values.dateOfBirth && values.dateOfBirth !== initial.dateOfBirth) body.dateOfBirth = values.dateOfBirth;
  if (!locked && values.gender && values.gender !== initial.gender) body.gender = values.gender;
  if ((values.displayName ?? '').trim() !== (initial.displayName ?? '').trim()) body.displayName = (values.displayName ?? '').trim();
  if (values.preferredLanguage !== initial.preferredLanguage) body.preferredLanguage = values.preferredLanguage || null;
  return body;
}

export const addressBody = (values) => ({
  location: Object.fromEntries(Object.entries(values).map(([key, value]) => [key, String(value).trim()])),
});

export const emergencyBody = (values) => ({
  emergencyContact: { name: values.name.trim(), relation: values.relation.trim(), phone: values.phone.trim() },
});

// ---------- medical ----------

export function medicalValues(medical) {
  const m = medical || {};
  return {
    careNeeds: [...(m.careNeeds || [])],
    conditions: [...(m.conditions || [])],
    chronicDiseases: [...(m.chronicDiseases || [])],
    surgeries: [...(m.surgeries || [])],
    allergies: [...(m.allergies || [])],
    medications: [...(m.medications || [])],
    currentProblems: m.currentProblems || '',
    specialCareNeeds: m.specialCareNeeds || '',
    mobilityLevel: m.mobility?.level || '',
    mobilityNotes: m.mobility?.notes || '',
    notes: m.notes || '',
    none: { allergies: !!m.none?.allergies, medications: !!m.none?.medications, chronicDiseases: !!m.none?.chronicDiseases, surgeries: !!m.none?.surgeries },
    shareWithProviders: m.shareWithProviders !== false,
  };
}

// Adds one typed item to a list: trimmed, no duplicates (any case), within the limits. Returns [list, errorKey]
export function addListItem(list, text) {
  const value = String(text || '').trim().replace(/\s+/g, ' ');
  if (!value) return [list, null];
  if (value.length > LIST_ITEM_MAX) return [list, 'itemTooLong'];
  if (list.some((item) => item.toLowerCase() === value.toLowerCase())) return [list, 'duplicate'];
  if (list.length >= LIST_LIMIT) return [list, 'listFull'];
  return [[...list, value], null];
}

export function checkMedical(values) {
  const errors = {};
  if (values.careNeeds.length > 8) errors.careNeeds = 'tooManyNeeds';
  for (const [field, max] of [['currentProblems', 1000], ['specialCareNeeds', 1000], ['notes', 1000], ['mobilityNotes', 300]]) {
    if (values[field].trim().length > max) errors[field] = 'tooLong';
  }
  for (const key of NONE_LISTS) {
    if (values.none[key] && values[key].length) errors[key] = 'noneConflict';
  }
  return errors;
}

export function medicalBody(values) {
  return {
    careNeeds: values.careNeeds,
    conditions: values.conditions,
    chronicDiseases: values.none.chronicDiseases ? [] : values.chronicDiseases,
    surgeries: values.none.surgeries ? [] : values.surgeries,
    allergies: values.none.allergies ? [] : values.allergies,
    medications: values.none.medications ? [] : values.medications,
    currentProblems: values.currentProblems.trim(),
    specialCareNeeds: values.specialCareNeeds.trim(),
    mobility: { level: values.mobilityLevel || null, notes: values.mobilityNotes.trim() },
    notes: values.notes.trim(),
    none: values.none,
    shareWithProviders: values.shareWithProviders,
  };
}

// ---------- photo ----------

export function photoError(file) {
  if (!file) return null;
  if (!PHOTO_TYPES.includes(file.type)) return 'photoType';
  if (file.size > PHOTO_MAX_BYTES) return 'photoSize';
  return null;
}

// The server's field name (e.g. "location.area", "emergencyContact.phone") → the form field it belongs to
export function serverField(field) {
  if (typeof field !== 'string') return null;
  return field.split('.').pop();
}
