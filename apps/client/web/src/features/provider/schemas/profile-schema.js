import { z } from 'zod';
import { BIO_MAX_LENGTH, BIO_MIN_LENGTH } from '../constants/setup-steps';

// Messages are translation keys inside the "provider" namespace.
const CURRENT_YEAR = new Date().getFullYear();

export const educationItemSchema = z.object({
  degree: z.string().trim().min(2, 'validation.required').max(120, 'validation.tooLong'),
  institution: z.string().trim().min(2, 'validation.required').max(120, 'validation.tooLong'),
  year: z
    .string()
    .trim()
    .refine((value) => value === '' || (/^\d{4}$/.test(value) && Number(value) >= 1960 && Number(value) <= CURRENT_YEAR), 'validation.year'),
});

export const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .max(80, 'validation.tooLong')
    .refine((value) => value.split(/\s+/).filter(Boolean).length >= 2, 'validation.nameMinWords'),
  professionId: z.string().min(1, 'validation.professionRequired'),
  yearsOfExperience: z
    .number({ message: 'validation.years' })
    .int('validation.years')
    .min(0, 'validation.years')
    .max(60, 'validation.years'),
  bio: z.string().trim().min(BIO_MIN_LENGTH, 'validation.bioMin').max(BIO_MAX_LENGTH, 'validation.bioMax'),
  education: z.array(educationItemSchema).max(5),
  certifications: z.array(z.object({ name: z.string().trim().min(1, 'validation.required').max(120, 'validation.tooLong'), issuer: z.string().trim().max(120, 'validation.tooLong'), certificateUrl: z.string().optional() })),
});

export function profileDefaults(profile, fallbackName = '') {
  return {
    fullName: profile?.fullName || fallbackName || '',
    professionId: profile?.profession?.id ?? '',
    yearsOfExperience: profile?.yearsOfExperience ?? 0,
    bio: profile?.bio ?? '',
    certifications: (profile?.certifications ?? []).map(c => ({ name: c.name ?? '', issuer: c.issuer ?? '', ...(c.certificateUrl ? { certificateUrl: c.certificateUrl } : {}) })),
    education: (profile?.education ?? []).map((item) => ({
      degree: item.degree ?? '',
      institution: item.institution ?? '',
      year: item.year ? String(item.year) : '',
    })),
  };
}

/** Form values → POST /profiles/provider body. A locked name (checked against the ID card) is not sent. */
export function toProfileBody(values, { nameLocked = false } = {}) {
  return {
    ...(nameLocked ? {} : { fullName: values.fullName.trim() }),
    professionId: values.professionId,
    yearsOfExperience: values.yearsOfExperience,
    bio: values.bio.trim(),
    certifications: values.certifications,
    education: values.education.map((item) => ({
      degree: item.degree.trim(),
      institution: item.institution.trim(),
      ...(item.year ? { year: Number(item.year) } : {}),
    })),
  };
}

/** Degree and school of each education item: what sends an approved profile back to review when it changes. */
export const educationKey = (items) => JSON.stringify((items ?? []).map((item) => [String(item?.degree ?? '').trim(), String(item?.institution ?? '').trim()]));
