import { PHONE_API_FORMAT } from '../constants';

const ARABIC_INDIC = '٠١٢٣٤٥٦٧٨٩';
const PERSIAN = '۰۱۲۳۴۵۶۷۸۹';
const EGYPT_MOBILE = /^01[0125]\d{8}$/;

export function toWesternDigits(value = '') {
  return String(value).replace(/[٠-٩۰-۹]/g, (digit) => {
    const arabic = ARABIC_INDIC.indexOf(digit);
    return String(arabic >= 0 ? arabic : PERSIAN.indexOf(digit));
  });
}

export function digitsOnly(value = '') {
  return toWesternDigits(value).replace(/\D/g, '');
}

/** Returns the canonical local form 01XXXXXXXXX, or null when the number is not a valid Egyptian mobile. */
export function normalizePhone(value) {
  let digits = digitsOnly(value);
  if (digits.startsWith('0020')) digits = digits.slice(4);
  else if (digits.startsWith('20') && digits.length === 12) digits = digits.slice(2);
  if (digits.length === 10 && digits.startsWith('1')) digits = `0${digits}`;
  return EGYPT_MOBILE.test(digits) ? digits : null;
}

/** Groups digits while typing: 010 1234 5678 (or 10 1234 5678 without the leading zero). */
export function formatPhoneInput(value) {
  let digits = digitsOnly(value);
  const withZero = digits.startsWith('0');
  digits = digits.slice(0, withZero ? 11 : 10);
  const sizes = withZero ? [3, 4, 4] : [2, 4, 4];
  const parts = [];
  let index = 0;
  for (const size of sizes) {
    if (index >= digits.length) break;
    parts.push(digits.slice(index, index + size));
    index += size;
  }
  return parts.join(' ');
}

/** +20 10 •••• 5678 */
export function maskPhone(localPhone) {
  if (!localPhone) return '';
  const national = localPhone.replace(/^0/, '');
  return `+20 ${national.slice(0, 2)} •••• ${national.slice(-4)}`;
}

export function toApiPhone(localPhone) {
  if (!localPhone) return localPhone;
  return PHONE_API_FORMAT === 'e164' ? `+20${localPhone.replace(/^0/, '')}` : localPhone;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Normalizes a login identifier (email when containing '@', else Egyptian phone in API format). */
export function normalizeIdentifier(value = '') {
  const trimmed = String(value).trim();
  if (!trimmed) return null;
  if (trimmed.includes('@')) {
    return EMAIL_PATTERN.test(trimmed) ? trimmed.toLowerCase() : null;
  }
  const local = normalizePhone(trimmed);
  return local ? toApiPhone(local) : null;
}
