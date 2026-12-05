const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const PERSIAN = "۰۱۲۳۴۵۶۷۸۹";
const EGYPT_MOBILE_LOCAL = /^01[0125]\d{8}$/;

/**
 * Converts Arabic-Indic / Persian digits to ASCII digits.
 */
function toWesternDigits(value = "") {
  return String(value).replace(/[٠-٩۰-۹]/g, (digit) => {
    const ar = ARABIC_INDIC.indexOf(digit);
    return String(ar >= 0 ? ar : PERSIAN.indexOf(digit));
  });
}

/**
 * Normalizes Egyptian mobile numbers (01xxxxxxxxx, +201xxxxxxxxx, 00201xxxxxxxxx, Arabic digits)
 * into E.164 format (+201xxxxxxxxx), or returns null if invalid.
 */
function normalizePhone(value) {
  if (value === undefined || value === null) return null;
  let digits = toWesternDigits(value).replace(/\D/g, "");

  if (digits.startsWith("0020")) {
    digits = `0${digits.slice(4)}`;
  } else if (digits.startsWith("20") && digits.length === 12) {
    digits = `0${digits.slice(2)}`;
  }

  if (!EGYPT_MOBILE_LOCAL.test(digits)) {
    return null;
  }

  return `+20${digits.slice(1)}`;
}

function isEgyptianMobile(value) {
  return normalizePhone(value) !== null;
}

module.exports = {
  toWesternDigits,
  normalizePhone,
  isEgyptianMobile,
};
