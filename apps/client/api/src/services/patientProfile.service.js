// The patient's own profile: personal details, address, language, emergency contact, the private medical section,
// the profile picture (Cloudflare R2) and how complete the profile is.
//
//   readProfile(user)              GET   /api/patient/profile
//   updatePersonal(user, body)     PATCH /api/patient/profile
//   updateMedical(user, body)      PUT   /api/patient/profile/medical
//   uploadPhoto / removePhoto      POST / DELETE /api/patient/profile/photo
//   photoRedirect(viewer, id)      GET   /api/profiles/patient-photo/:profileId (the patient, or a provider they booked)
//   careInfoForProvider(...)       GET   /api/provider/visits/:bookingId/care-info
//
// Medical information is select:false on the model: only the functions here that are meant to return it ask for it.
const crypto = require("crypto");
const PatientProfile = require("../models/PatientProfile");
const { Booking } = require("../models/Booking");
const ProviderProfile = require("../models/ProviderProfile");
const r2 = require("./r2.service");
const { httpError, isObjectId } = require("../utils/httpError");
const { normalizePhone, isEgyptianMobile } = require("../utils/phone");
const { toGovernorateKey, governorateName } = require("../utils/governorates");
const { publicBase } = require("../utils/localFileUrl");
const { normalizeAvatar } = require("../utils/avatarImage");
const { CARE_NEED_CODES, MOBILITY_LEVELS, LANGUAGES, NONE_ANSWERS } = require("../config/patientCare");

const MINIMUM_AGE = 16;
const PHOTO_URL_SECONDS = 600;
const LIST_LIMIT = 20;
const LIST_ITEM_MAX = 80;
// Bookings during which the provider may read the care-relevant medical part (when the patient shares it)
const CARE_INFO_STATUSES = ["confirmed", "upcoming", "provider_on_the_way", "arrived", "in_progress"];

const invalid = (field, message) => httpError(400, message, "VALIDATION_ERROR", { field });

function ageOn(dateOfBirth, now = new Date()) {
  let age = now.getFullYear() - dateOfBirth.getFullYear();
  const months = now.getMonth() - dateOfBirth.getMonth();
  if (months < 0 || (months === 0 && now.getDate() < dateOfBirth.getDate())) age -= 1;
  return age;
}

// Text from a body field: trimmed; "" clears it. Too long, or not text, is a 400 that names the field.
function readText(value, field, { max = 200, min = 0 } = {}) {
  if (value === undefined) return undefined;
  if (value === null || value === "") return "";
  if (typeof value !== "string") throw invalid(field, `${field} must be text.`);
  const text = value.trim().replace(/\s+/g, " ");
  if (text.length > max) throw invalid(field, `${field} must be at most ${max} characters.`);
  if (text && text.length < min) throw invalid(field, `${field} must be at least ${min} characters.`);
  return text;
}

// A free-text list (conditions, allergies...): trimmed, without duplicates, at most 20 items of 80 characters
function readList(value, field) {
  if (value === undefined) return undefined;
  if (!Array.isArray(value)) throw invalid(field, `${field} must be a list.`);
  if (value.length > LIST_LIMIT) throw invalid(field, `${field} can hold at most ${LIST_LIMIT} items.`);
  const seen = new Set();
  const list = [];
  for (const item of value) {
    if (typeof item !== "string") throw invalid(field, `${field} items must be text.`);
    const text = item.trim().replace(/\s+/g, " ");
    if (!text) continue;
    if (text.length > LIST_ITEM_MAX) throw invalid(field, `${field} items must be at most ${LIST_ITEM_MAX} characters.`);
    const key = text.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      list.push(text);
    }
  }
  return list;
}

// ---------- shaping ----------

const plain = (doc) => (doc && typeof doc.toObject === "function" ? doc.toObject() : doc || {});

// The canonical medical content: what a review vouches for. Same order and same fields in the Admin API.
function medicalContent(info = {}) {
  return {
    careNeeds: info.careNeeds || [],
    conditions: info.conditions || [],
    chronicDiseases: info.chronicDiseases || [],
    currentProblems: info.currentProblems || "",
    specialCareNeeds: info.specialCareNeeds || "",
    surgeries: info.surgeries || [],
    allergies: info.allergies || [],
    medications: info.medications || [],
    mobility: { level: info.mobility?.level || null, notes: info.mobility?.notes || "" },
    notes: info.notes || "",
    none: Object.fromEntries(NONE_ANSWERS.map((key) => [key, info.none?.[key] === true]))
  };
}

const medicalDigest = (info) => crypto.createHash("sha256").update(JSON.stringify(medicalContent(info))).digest("hex");

// The medical section as the patient (or an admin with the medical permission) sees it
function shapeMedical(raw) {
  const info = plain(raw);
  const content = medicalContent(info);
  const reviewed = Boolean(info.review?.digest) && info.review.digest === medicalDigest(info);
  return {
    ...content,
    shareWithProviders: info.shareWithProviders !== false,
    updatedAt: info.updatedAt || null,
    // patient-provided until a qualified admin reviews this exact content
    source: reviewed ? "reviewed" : "patient",
    review: reviewed ? { at: info.review.at, byName: info.review.byName || null, note: info.review.note || null } : null,
    reviewOutdated: Boolean(info.review?.digest) && !reviewed
  };
}

// Where the photo is served from (never the bucket key)
const patientPhotoUrl = (profileId, version) =>
  `${publicBase()}/api/profiles/patient-photo/${profileId}?v=${version || Date.now()}`;

function shapeProfile(rawProfile, user) {
  const profile = plain(rawProfile);
  const location = profile.location || {};
  const area = location.area || location.city || "";
  return {
    id: profile._id,
    fullName: profile.fullName || "",
    displayName: profile.displayName || "",
    dateOfBirth: profile.dateOfBirth || null,
    gender: profile.gender || null,
    photoUrl: profile.photoUrl || null,
    preferredLanguage: profile.preferredLanguage || null,
    identityStatus: profile.identityStatus || "none",
    // the account's own contact details (managed by sign-in, shown here read-only)
    phone: user?.phone || null,
    phoneVerified: user?.phoneVerified === true,
    email: user?.email || null,
    emailVerified: user?.emailVerified === true,
    location: {
      governorate: location.governorate || "",
      governorateKey: toGovernorateKey(location.governorate) || null,
      area,
      city: area,
      street: location.street || "",
      building: location.building || "",
      floor: location.floor || "",
      apartment: location.apartment || "",
      landmark: location.landmark || "",
      address: location.address || ""
    },
    emergencyContact: {
      name: profile.emergencyContact?.name || "",
      relation: profile.emergencyContact?.relation || "",
      phone: profile.emergencyContact?.phone || ""
    },
    createdAt: profile.createdAt || null,
    updatedAt: profile.updatedAt || null
  };
}

// ---------- completion ----------

// What a complete profile holds, by weight (100 in total). `required` items are the ones a booking needs.
const COMPLETION_ITEMS = [
  { key: "photo", section: "personal", weight: 8, done: (p) => Boolean(p.photoUrl) },
  { key: "fullName", section: "personal", weight: 8, required: true, done: (p) => Boolean(p.fullName?.trim()) },
  { key: "dateOfBirth", section: "personal", weight: 8, required: true, done: (p) => Boolean(p.dateOfBirth) },
  { key: "gender", section: "personal", weight: 6, required: true, done: (p) => Boolean(p.gender) },
  { key: "contact", section: "personal", weight: 6, done: (p, user) => Boolean(user?.phone || user?.email) },
  { key: "preferredLanguage", section: "personal", weight: 4, done: (p) => Boolean(p.preferredLanguage) },
  { key: "governorate", section: "address", weight: 8, required: true, done: (p) => Boolean(p.location?.governorate) },
  { key: "area", section: "address", weight: 8, required: true, done: (p) => Boolean(p.location?.area || p.location?.city) },
  { key: "address", section: "address", weight: 8, done: (p) => Boolean(p.location?.street || p.location?.address) },
  { key: "emergencyContact", section: "emergency", weight: 10, done: (p) => Boolean(p.emergencyContact?.name && p.emergencyContact?.phone) },
  { key: "careNeeds", section: "medical", weight: 12, done: (p, user, m) => Boolean(m?.careNeeds?.length) },
  {
    key: "medicalBackground",
    section: "medical",
    weight: 14,
    // answered: something written, or "none" ticked, for allergies and medications
    done: (p, user, m) =>
      Boolean(m && (m.allergies?.length || m.none?.allergies) && (m.medications?.length || m.none?.medications))
  }
];

function completionOf(rawProfile, user, rawMedical) {
  const profile = plain(rawProfile);
  const medical = rawMedical ? plain(rawMedical) : null;
  const items = COMPLETION_ITEMS.map((item) => ({
    key: item.key,
    section: item.section,
    weight: item.weight,
    required: item.required === true,
    done: item.done(profile, user, medical)
  }));
  const total = items.reduce((sum, item) => sum + item.weight, 0);
  const earned = items.filter((item) => item.done).reduce((sum, item) => sum + item.weight, 0);
  return {
    percent: Math.round((earned / total) * 100),
    items,
    missing: items.filter((item) => !item.done).map((item) => item.key),
    requiredMissing: items.filter((item) => item.required && !item.done).map((item) => item.key)
  };
}

// ---------- reads ----------

async function findOrCreate(user, { withMedical = false } = {}) {
  const query = PatientProfile.findOne({ userId: user._id });
  if (withMedical) query.select("+healthInfo");
  let profile = await query;
  if (!profile) {
    // The sign-up flow normally creates it; a phone account may have no email to borrow a name from
    const fallbackName = user.email ? String(user.email).split("@")[0] : "Patient";
    try {
      profile = await PatientProfile.create({ userId: user._id, fullName: fallbackName });
    } catch (error) {
      if (error?.code !== 11000) throw error;
      profile = await PatientProfile.findOne({ userId: user._id }).select(withMedical ? "+healthInfo" : "");
    }
  }
  return profile;
}

async function readProfile(user) {
  const profile = await findOrCreate(user, { withMedical: true });
  const medical = profile.healthInfo ? shapeMedical(profile.healthInfo) : shapeMedical({});
  return {
    profile: shapeProfile(profile, user),
    medical,
    completion: completionOf(profile, user, profile.healthInfo)
  };
}

// ---------- writes ----------

// Personal details, address, language and emergency contact. Name, date of birth and gender lock once identity is
// verified (and while the ID is being reviewed); the display name stays free.
async function updatePersonal(user, body = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalid("body", "Send the fields to change.");
  const profile = await findOrCreate(user);
  const verified = profile.identityStatus === "verified";
  const originalIdentity = { _id: profile._id, fullName: profile.fullName, dateOfBirth: profile.dateOfBirth, identityStatus: profile.identityStatus, verificationRevision: profile.verificationRevision };

  const fullName = readText(body.fullName, "fullName", { max: 80, min: 2 });
  if (fullName !== undefined) {
    if (!fullName) throw invalid("fullName", "fullName is required.");
    if (verified && fullName !== profile.fullName) {
      throw httpError(400, "Full name is locked and cannot be modified after identity verification.", "PROFILE_LOCKED", { field: "fullName" });
    }
    profile.fullName = fullName;
  }

  if (body.dateOfBirth !== undefined) {
    const dob = body.dateOfBirth ? new Date(body.dateOfBirth) : null;
    if (!dob || Number.isNaN(dob.getTime()) || dob > new Date()) throw invalid("dateOfBirth", "Invalid dateOfBirth.");
    if (verified && profile.dateOfBirth && dob.getTime() !== new Date(profile.dateOfBirth).getTime()) {
      throw httpError(400, "Date of birth is locked and cannot be modified after identity verification.", "PROFILE_LOCKED", { field: "dateOfBirth" });
    }
    if (ageOn(dob) < MINIMUM_AGE) {
      throw httpError(400, "Patient must be at least 16 years of age.", "UNDER_MINIMUM_AGE", { field: "dateOfBirth" });
    }
    if (ageOn(dob) > 120) throw invalid("dateOfBirth", "Invalid dateOfBirth.");
    profile.dateOfBirth = dob;
  }

  if (body.displayName !== undefined) {
    const displayName = readText(body.displayName, "displayName", { max: 80, min: 2 });
    profile.displayName = displayName || undefined;
  }

  if (body.gender !== undefined) {
    if (!["male", "female"].includes(body.gender)) throw invalid("gender", "gender must be male or female.");
    if (["verified", "pending"].includes(profile.identityStatus) && profile.gender && body.gender !== profile.gender) {
      throw httpError(400, "Gender is locked and cannot be modified after identity verification.", "PROFILE_LOCKED", { field: "gender" });
    }
    profile.gender = body.gender;
  }

  if (body.preferredLanguage !== undefined) {
    if (body.preferredLanguage !== null && !LANGUAGES.includes(body.preferredLanguage)) {
      throw invalid("preferredLanguage", "preferredLanguage must be ar or en.");
    }
    profile.preferredLanguage = body.preferredLanguage || undefined;
  }

  if (body.location !== undefined) {
    const input = body.location;
    if (!input || typeof input !== "object" || Array.isArray(input)) throw invalid("location", "location must be an object.");
    const current = plain(profile.location);
    const next = { ...current };
    if (input.governorate !== undefined) {
      const value = readText(input.governorate, "location.governorate", { max: 60 });
      if (value && !toGovernorateKey(value)) throw invalid("location.governorate", "Unknown governorate.");
      // stored as the English name the other screens already write (keys and Arabic names map to it)
      next.governorate = value ? governorateName(toGovernorateKey(value), "en") : "";
    }
    // `area` is the field's name; `city` is accepted from older screens
    const areaInput = input.area !== undefined ? input.area : input.city;
    if (areaInput !== undefined) {
      const value = readText(areaInput, "location.area", { max: 80 });
      next.area = value;
      next.city = value;
    }
    for (const [field, max] of [["street", 160], ["building", 40], ["floor", 20], ["apartment", 20], ["landmark", 160]]) {
      if (input[field] !== undefined) next[field] = readText(input[field], `location.${field}`, { max });
    }
    if (input.address !== undefined) next.address = readText(input.address, "location.address", { max: 300 });
    // the one-line address follows the parts when they are given
    const parts = [next.street, next.building && `#${next.building}`, next.floor, next.apartment, next.landmark].filter(Boolean);
    if (parts.length) next.address = parts.join("، ").slice(0, 300);
    profile.location = next;
  }

  if (body.emergencyContact !== undefined) {
    const input = body.emergencyContact;
    if (input !== null && (typeof input !== "object" || Array.isArray(input))) {
      throw invalid("emergencyContact", "emergencyContact must be an object.");
    }
    const name = readText(input?.name, "emergencyContact.name", { max: 80, min: 2 }) || "";
    const relation = readText(input?.relation, "emergencyContact.relation", { max: 40 }) || "";
    let phone = "";
    if (input?.phone) {
      phone = normalizePhone(input.phone);
      if (!phone || !isEgyptianMobile(phone)) throw invalid("emergencyContact.phone", "Enter a valid Egyptian mobile number.");
      if (user.phone && normalizePhone(user.phone) === phone) {
        throw invalid("emergencyContact.phone", "The emergency contact needs a number other than yours.");
      }
    }
    if ((name && !phone) || (!name && phone)) {
      throw invalid(name ? "emergencyContact.phone" : "emergencyContact.name", "An emergency contact needs a name and a phone number.");
    }
    profile.emergencyContact = { name, relation, phone };
  }

  const guard = await require("./patientIdentityFields").identityWriteGuard(originalIdentity, { fullName: profile.fullName, dateOfBirth: profile.dateOfBirth });
  if (guard) profile.$where = guard;
  try { await profile.save(); } catch (error) {
    if (guard && error.name === "DocumentNotFoundError") throw httpError(409, "Identity state changed. Refresh and try again.", "VERIFICATION_CHANGED");
    throw error;
  }
  return readProfile(user);
}

// The private medical section: replaced as a whole (the form always sends all of it)
async function updateMedical(user, body = {}) {
  if (!body || typeof body !== "object" || Array.isArray(body)) throw invalid("body", "Send the medical information.");
  const careNeeds = body.careNeeds === undefined ? [] : body.careNeeds;
  if (!Array.isArray(careNeeds) || careNeeds.some((code) => !CARE_NEED_CODES.includes(code))) {
    throw invalid("careNeeds", "Unknown care need.");
  }
  if (careNeeds.length > 8) throw invalid("careNeeds", "Pick at most 8 care needs.");
  const mobilityLevel = body.mobility?.level ?? null;
  if (mobilityLevel !== null && mobilityLevel !== "" && !MOBILITY_LEVELS.includes(mobilityLevel)) {
    throw invalid("mobility.level", "Unknown mobility level.");
  }
  if (body.shareWithProviders !== undefined && typeof body.shareWithProviders !== "boolean") {
    throw invalid("shareWithProviders", "shareWithProviders must be true or false.");
  }

  const lists = {};
  for (const field of ["conditions", "chronicDiseases", "surgeries", "allergies", "medications"]) {
    lists[field] = readList(body[field] ?? [], field);
  }
  const none = {};
  for (const key of NONE_ANSWERS) {
    const value = body.none?.[key] === true;
    // "none" and a written item cannot both be true
    if (value && lists[key].length) throw invalid(`none.${key}`, `Remove the ${key} you wrote, or untick "none".`);
    none[key] = value;
  }

  const profile = await findOrCreate(user, { withMedical: true });
  const previous = plain(profile.healthInfo);
  profile.healthInfo = {
    careNeeds: [...new Set(careNeeds)],
    ...lists,
    currentProblems: readText(body.currentProblems ?? "", "currentProblems", { max: 1000 }),
    specialCareNeeds: readText(body.specialCareNeeds ?? "", "specialCareNeeds", { max: 1000 }),
    mobility: {
      level: mobilityLevel || undefined,
      notes: readText(body.mobility?.notes ?? "", "mobility.notes", { max: 300 })
    },
    notes: readText(body.notes ?? "", "notes", { max: 1000 }),
    none,
    shareWithProviders: body.shareWithProviders !== undefined ? body.shareWithProviders : previous.shareWithProviders !== false,
    updatedAt: new Date(),
    // the review stays stored: it still vouches for the content if nothing changed
    ...(previous.review ? { review: previous.review } : {})
  };
  await profile.save();
  return readProfile(user);
}

// ---------- photo ----------

async function uploadPhoto(user, file) {
  if (!file) throw httpError(400, 'No photo uploaded. Send it in the "photo" field.', "PHOTO_REQUIRED");
  const image = await normalizeAvatar(file);
  const profile = await findOrCreate(user);
  const current = await PatientProfile.findById(profile._id).select("+photoKey").lean();
  const prefix = `avatars/patients/${profile._id}/`;
  const key = `${prefix}${Date.now()}-${crypto.randomBytes(8).toString("hex")}.webp`;
  await r2.putObject({ key, body: image, contentType: "image/webp", contentLength: image.length });
  const previousKey = current?.photoKey || null;
  // compare-and-set: two uploads at once never delete the winning photo
  const result = await PatientProfile.updateOne(
    { _id: profile._id, userId: user._id, photoKey: previousKey },
    { $set: { photoKey: key, photoUrl: patientPhotoUrl(profile._id, `${Date.now()}-${crypto.randomBytes(4).toString("hex")}`) } }
  );
  if (!result.matchedCount) {
    await r2.deleteObject(key).catch(() => {});
    throw httpError(409, "Profile photo changed. Refresh and try again.", "PHOTO_CHANGED");
  }
  if (previousKey && previousKey.startsWith(prefix) && previousKey !== key) {
    await r2.deleteObject(previousKey).catch(() => console.warn("Old patient photo cleanup failed."));
  }
  return readProfile(user);
}

async function removePhoto(user) {
  const profile = await PatientProfile.findOne({ userId: user._id }).select("+photoKey").lean();
  if (!profile) throw httpError(404, "Patient profile not found.", "NOT_FOUND");
  const key = profile.photoKey || null;
  const result = await PatientProfile.updateOne(
    { _id: profile._id, userId: user._id, photoKey: key },
    { $unset: { photoKey: "", photoUrl: "" } }
  );
  if (!result.matchedCount) throw httpError(409, "Profile photo changed. Refresh and try again.", "PHOTO_CHANGED");
  if (key && key.startsWith(`avatars/patients/${profile._id}/`)) {
    await r2.deleteObject(key).catch(() => console.warn("Old patient photo cleanup failed."));
  }
  return readProfile(user);
}

// Who may see a patient's photo: the patient, and a provider who has (or had) a booking with them
async function canSeePatientPhoto(viewer, profile) {
  if (!viewer || !profile) return false;
  if (String(profile.userId) === String(viewer._id)) return true;
  if (viewer.role !== "provider") return false;
  const provider = await ProviderProfile.findOne({ userId: viewer._id }).select("_id").lean();
  if (!provider) return false;
  return Boolean(await Booking.exists({ patientId: profile._id, providerId: provider._id }));
}

// A short-lived R2 link to the photo, for the patient or a provider who booked them (404 for anyone else)
async function photoLink(viewer, profileId) {
  if (!isObjectId(profileId)) throw httpError(404, "Photo not found.", "NOT_FOUND");
  const profile = await PatientProfile.findById(profileId).select("+photoKey userId").lean();
  if (!profile?.photoKey || !(await canSeePatientPhoto(viewer, profile))) throw httpError(404, "Photo not found.", "NOT_FOUND");
  return r2.createDownloadUrl({ key: profile.photoKey, expiresIn: PHOTO_URL_SECONDS });
}

// ---------- providers ----------

// What a provider on an active booking needs to care for the patient safely, when the patient shares it
async function careInfoForProvider(providerUser, bookingId) {
  if (!isObjectId(bookingId)) throw httpError(404, "Booking not found.", "NOT_FOUND");
  const provider = await ProviderProfile.findOne({ userId: providerUser._id }).select("_id").lean();
  if (!provider) throw httpError(404, "Booking not found.", "NOT_FOUND");
  const booking = await Booking.findOne({ _id: bookingId, providerId: provider._id }).select("patientId status").lean();
  if (!booking) throw httpError(404, "Booking not found.", "NOT_FOUND");
  if (!CARE_INFO_STATUSES.includes(booking.status)) {
    return { available: false, reason: "booking_not_active" };
  }
  const profile = await PatientProfile.findById(booking.patientId).select("+healthInfo").lean();
  const info = profile?.healthInfo;
  if (!info || info.shareWithProviders === false) return { available: false, reason: info ? "not_shared" : "not_provided" };
  const medical = shapeMedical(info);
  // only what bears on a home visit: never the free-form history notes
  return {
    available: true,
    careInfo: {
      careNeeds: medical.careNeeds,
      allergies: medical.allergies,
      noAllergies: medical.none.allergies,
      medications: medical.medications,
      chronicDiseases: medical.chronicDiseases,
      mobility: medical.mobility,
      specialCareNeeds: medical.specialCareNeeds,
      source: medical.source,
      updatedAt: medical.updatedAt
    }
  };
}

module.exports = {
  MINIMUM_AGE,
  COMPLETION_ITEMS,
  ageOn,
  medicalContent,
  medicalDigest,
  shapeMedical,
  shapeProfile,
  completionOf,
  readProfile,
  updatePersonal,
  updateMedical,
  uploadPhoto,
  removePhoto,
  photoLink,
  canSeePatientPhoto,
  careInfoForProvider
};
