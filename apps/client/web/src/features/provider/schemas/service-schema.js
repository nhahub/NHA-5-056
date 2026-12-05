import { z } from 'zod';
import { SERVICE_DURATIONS } from '../constants/schedule';
import { PUBLICATION } from '../constants/statuses';

export const SERVICE_PRICE_MIN = 50;
export const SERVICE_PRICE_MAX = 20000;

const area = z.object({ governorate: z.string().min(1), city: z.string().min(1) });

export const serviceSchema = z.object({
  title: z.string().trim().min(4, 'validation.titleMin').max(80, 'validation.tooLong'),
  description: z.string().trim().min(20, 'validation.descriptionMin').max(1000, 'validation.tooLong'),
  price: z
    .number({ message: 'validation.price' })
    .min(SERVICE_PRICE_MIN, 'validation.price')
    .max(SERVICE_PRICE_MAX, 'validation.price'),
  durationMinutes: z.number().refine((value) => SERVICE_DURATIONS.includes(value), 'validation.duration'),
  serviceAreas: z.array(area).min(1, 'validation.areasRequired'),
  categoryId: z.string().optional(),
  publish: z.boolean(),
});

export function serviceDefaults(service, profileAreas = []) {
  return {
    title: service?.title ?? '',
    description: service?.description ?? '',
    price: service?.price ?? undefined,
    durationMinutes: service?.durationMinutes ?? 60,
    serviceAreas: service?.serviceAreas?.length ? service.serviceAreas : profileAreas,
    categoryId: service?.categoryId ?? '',
    publish: service ? service.publicationStatus === PUBLICATION.PUBLISHED : true,
  };
}

/** Form values → POST/PUT /services body (see PROVIDER_ENDPOINTS.createService). */
export function toServiceValues(values) {
  return {
    title: values.title.trim(),
    description: values.description.trim(),
    price: values.price,
    currency: 'EGP',
    durationMinutes: values.durationMinutes,
    serviceAreas: values.serviceAreas.map(({ governorate, city }) => ({ governorate, city })),
    categoryId: values.categoryId || undefined,
    publicationStatus: values.publish ? PUBLICATION.PUBLISHED : PUBLICATION.DRAFT,
  };
}
