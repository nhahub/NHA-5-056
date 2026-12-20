"use strict";
// What the AI read from a patient's national ID photo, in the form we keep.
//
// The full 14-digit number is never stored. We keep its last 4 digits (shown to staff, like a
// bank card) and, when NATIONAL_ID_HASH_SECRET is set, a keyed hash so staff can see that the
// same card was used on another account. Without the secret no hash is kept.
const { createHmac } = require("node:crypto");

const secret = () => {
  const value = process.env.NATIONAL_ID_HASH_SECRET || "";
  return value.length >= 32 ? value : null;
};

const nationalIdHash = (nationalId) => {
  const key = secret();
  return key ? createHmac("sha256", key).update(`tabibi-national-id-v1\n${nationalId}`).digest("hex") : null;
};

const day = (value) => (typeof value === "string" ? new Date(`${value}T00:00:00Z`) : null);

// fields: the sanitized `fields` from the AI (document-ai/preflight fieldsOf), or null.
function storedCardRead(fields) {
  if (!fields) return undefined;
  const read = {};
  if (fields.birthDate) read.birthDate = day(fields.birthDate);
  if (fields.gender) read.gender = fields.gender;
  if (fields.cardExpiresAt) read.cardExpiresAt = day(fields.cardExpiresAt);
  if (fields.nationalId) {
    read.nationalIdLast4 = fields.nationalId.slice(-4);
    const hash = nationalIdHash(fields.nationalId);
    if (hash) read.nationalIdHash = hash;
  }
  if (!Object.keys(read).length) return undefined;
  read.readAt = new Date();
  return read;
}

const isoDay = (value) => (value ? new Date(value).toISOString().slice(0, 10) : undefined);

// What the patient and staff may see: never the hash.
function publicCardRead(read) {
  if (!read) return undefined;
  const view = {
    birthDate: isoDay(read.birthDate),
    gender: read.gender || undefined,
    nationalIdLast4: read.nationalIdLast4 || undefined,
    cardExpiresAt: isoDay(read.cardExpiresAt)
  };
  return Object.values(view).some(Boolean) ? view : undefined;
}

module.exports = { storedCardRead, publicCardRead, nationalIdHash };
