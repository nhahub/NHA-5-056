import type { PatientCardFlag } from './types';

/** One line per flag from the ID-card read, in both admin languages (queue tooltip and decision view). */
export const CARD_FLAG_TEXT: Record<PatientCardFlag, { en: string; ar: string }> = {
  birth_date_differs: { en: 'Birth date on the ID differs from the profile', ar: 'تاريخ الميلاد في البطاقة مختلف عن الملف' },
  gender_differs: { en: 'Gender on the ID differs from the profile', ar: 'النوع في البطاقة مختلف عن الملف' },
  card_expired: { en: 'The ID card looks expired', ar: 'البطاقة تبدو منتهية' },
  same_id_other_account: { en: 'The same ID number was uploaded on another account', ar: 'نفس الرقم القومي اترفع على حساب تاني' },
};
