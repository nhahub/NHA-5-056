"use strict";
// The parts of an automatic-check refusal the app may show (verification-ai/gate.js): fixed codes and the
// person's own card values, never anything the AI service said in its own words.

const ISSUE = /^[a-z][a-z0-9_]{1,39}$/;
const RETAKE = ["idDocument", "idBackDocument", "selfie", "profile"];
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;
const KEY = /^[a-z0-9][a-z0-9_]{1,59}$/;
const text = (value) => (typeof value === "string" && value.trim() ? value.trim().slice(0, 200) : null);

const isCheckUnavailable = (error) => error?.code === "VERIFICATION_CHECK_UNAVAILABLE";

function publicCheckFields(error) {
  if (!error || !(error.statusCode < 500 || isCheckUnavailable(error))) return {};
  const out = {};
  if (Array.isArray(error.issues)) {
    const issues = [...new Set(error.issues.filter((issue) => typeof issue === "string" && ISSUE.test(issue)))].slice(0, 12);
    out.issues = issues;
  }
  if (RETAKE.includes(error.retake)) out.retake = error.retake;
  if (Number.isInteger(error.attemptsLeft) && error.attemptsLeft >= 0 && error.attemptsLeft <= 20) out.attemptsLeft = error.attemptsLeft;
  if (typeof error.cardBirthDate === "string" && ISO_DAY.test(error.cardBirthDate)) out.cardBirthDate = error.cardBirthDate;
  if (["male", "female"].includes(error.cardGender)) out.cardGender = error.cardGender;
  const detected = error.detectedDocument;
  if (detected && KEY.test(detected.key || "")) out.detectedDocument = { key: detected.key, label: text(detected.label), labelAr: text(detected.labelAr) };
  return out;
}

module.exports = { publicCheckFields, isCheckUnavailable };
