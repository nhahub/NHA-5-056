import { z } from 'zod';

/** Matches the backend rule: licenseExpiry must be in the future. */
export const applicationSchema = z.object({
  licenseNumber: z
    .string()
    .trim()
    .min(3, 'validation.licenseRequired')
    .max(40, 'validation.tooLong')
    .regex(/^[\p{L}\p{N}\-/ ]+$/u, 'validation.licenseFormat'),
  licenseExpiry: z
    .string()
    .min(1, 'validation.expiryRequired')
    .refine((value) => {
      const time = Date.parse(value);
      return Number.isFinite(time) && time > Date.now();
    }, 'validation.expiryPast'),
  confirm: z.literal(true, { message: 'validation.confirmRequired' }),
});
