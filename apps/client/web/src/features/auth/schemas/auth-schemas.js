import { z } from 'zod';
import { ROLES } from '../constants';
import { normalizeIdentifier, normalizePhone } from '../utils/phone';

// Messages are translation keys inside the "auth" namespace, matching backend auth.validation.js.
const strongPassword = z
  .string()
  .min(1, 'validation.passwordRequired')
  .refine(
    (value) => value.length >= 8 && /[a-z]/.test(value) && /[A-Z]/.test(value) && /[0-9]/.test(value),
    'validation.passwordRules',
  );

export const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(1, 'validation.identifierRequired')
    .refine((value) => normalizeIdentifier(value) !== null, 'validation.identifierInvalid'),
  password: z.string().min(1, 'validation.passwordRequired'),
});

export const registerSchema = z.object({
  fullName: z
    .string()
    .trim()
    .refine((value) => value.split(/\s+/).filter(Boolean).length >= 3, 'validation.nameMinWords'),
  email: z.string().trim().min(1, 'validation.emailRequired').email('validation.emailInvalid'),
  phone: z
    .string()
    .trim()
    .min(1, 'validation.phoneRequired')
    .refine((value) => normalizePhone(value) !== null, 'validation.phoneInvalid'),
  password: strongPassword,
  role: z.enum([ROLES.PATIENT, ROLES.PROVIDER]),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().min(1, 'validation.emailRequired').email('validation.emailInvalid'),
});

export const resetPasswordSchema = z
  .object({
    code: z
      .string()
      .trim()
      .regex(/^\d{6}$/, 'validation.otpInvalid'),
    newPassword: strongPassword,
    confirmPassword: z.string().min(1, 'validation.confirmRequired'),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'validation.passwordMismatch',
    path: ['confirmPassword'],
  });
