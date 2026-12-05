/**
 * Patient Profile & Verification Validation Schemas
 * Uses Zod for runtime type safety and validation with business rules
 */

import { z } from 'zod';

/** Minimum age requirement */
const MINIMUM_AGE = 16;

/** Calculate age from date of birth */
function calculateAge(dateOfBirth) {
  const today = new Date();
  let age = today.getFullYear() - dateOfBirth.getFullYear();
  const monthDiff = today.getMonth() - dateOfBirth.getMonth();
  if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < dateOfBirth.getDate())) {
    age--;
  }
  return age;
}

/**
 * Shared location schema for profile editing
 */
const locationSchema = z.object({
  governorate: z.string().trim().min(1, 'Governorate is required').optional().default(''),
  city: z.string().trim().min(1, 'City is required').optional().default(''),
  address: z.string().trim().optional().default(''),
});

/**
 * Shared health info schema
 */
const healthInfoSchema = z.object({
  conditions: z.array(z.string().trim()).optional().default([]),
  allergies: z.array(z.string().trim()).optional().default([]),
  notes: z.string().trim().max(500).optional().default(''),
});

/**
 * Schema for updating patient profile
 * Respects profile lock: fullName and dateOfBirth are immutable after identity verification
 */
export const updatePatientProfileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Full name must be at least 2 characters')
    .max(80, 'Full name must be at most 80 characters')
    .optional(),
  dateOfBirth: z
    .date()
    .or(z.string().pipe(z.coerce.date()))
    .optional()
    .refine(
      (val) => {
        if (!val) return true; // Optional field
        const age = calculateAge(val instanceof Date ? val : new Date(val));
        return age >= MINIMUM_AGE;
      },
      {
        message: `You must be at least ${MINIMUM_AGE} years old`,
        path: ['dateOfBirth'],
      }
    ),
  gender: z.enum(['male', 'female'], {
    errorMap: () => ({ message: 'Please select your gender' })
  }),
  location: locationSchema.optional(),
  healthInfo: healthInfoSchema.optional(),
});

/**
 * Schema for submitting identity verification
 * Uses document IDs from uploaded documents, not URLs
 */
export const submitIdentityVerificationSchema = z.object({
  idDocumentId: z
    .string()
    .min(1, 'ID document is required'),
  selfieDocumentId: z
    .string()
    .min(1, 'Selfie is required'),
});

/**
 * Error code mapping for backend error responses
 * Maps domain-specific error codes to user-friendly messages
 */
export const PROFILE_ERROR_CODES = {
  PROFILE_LOCKED: 'Your profile is locked because your identity has been verified. You cannot change your name or date of birth.',
  UNDER_MINIMUM_AGE: `You must be at least ${MINIMUM_AGE} years old to use this platform.`,
  PROFILE_INCOMPLETE: 'Please complete your profile (full name, date of birth, gender, governorate, and city) before submitting a request.',
  IDENTITY_NOT_VERIFIED: 'Your identity must be verified before you can create service requests. Please complete identity verification.',
  ALREADY_VERIFIED: 'Your identity is already verified.',
  PENDING_EXISTS: 'You already have a verification submission pending review. Please wait for the admin decision.',
};

/**
 * User-friendly names for verification statuses
 */
export const VERIFICATION_STATUS_LABELS = {
  none: 'Not started',
  pending: 'Pending review',
  verified: 'Verified',
  rejected: 'Rejected',
};

/**
 * User-friendly descriptions for verification statuses
 */
export const VERIFICATION_STATUS_DESCRIPTIONS = {
  none: 'You have not submitted your identity for verification yet.',
  pending: 'Your identity verification is pending review by our admin team.',
  verified: 'Your identity has been verified. You can now book services.',
  rejected: 'Your identity verification was rejected. Please check the reason below and resubmit.',
};
