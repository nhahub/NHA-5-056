import { ApiError } from '@/lib/api/client';
import { catalogApi } from '@/features/service-catalog/services/catalog-api';
import { DISTRICTS, GOVERNORATES } from '@/features/provider/constants/egypt-areas';

function normalizeLocation(value) {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLowerCase()
    .replace(/[ً-ْ]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\s_-]+/g, '');
}

/**
 * The public catalog API filters coverage by governorate, not by free-form city.
 * Accept a governorate or one of the districts already supported by the Client UI,
 * then translate it to the canonical governorate name expected by the API.
 */
export function resolveLandingGovernorate(value) {
  const target = normalizeLocation(value);
  if (!target) return '';

  const governorate = GOVERNORATES.find((item) =>
    [item.value, item.ar].some((candidate) => normalizeLocation(candidate) === target),
  );
  if (governorate) return governorate.value;

  for (const [parentGovernorate, districts] of Object.entries(DISTRICTS)) {
    if (districts.some((district) =>
      [district.value, district.ar].some((candidate) => normalizeLocation(candidate) === target),
    )) {
      return parentGovernorate;
    }
  }

  return null;
}

function localized(ar, en, locale) {
  return locale === 'ar' ? ar || en || '' : en || ar || '';
}

export async function getLandingCategories({ signal, locale = 'en' } = {}) {
  const categories = await catalogApi.listCategories({ signal });

  return categories
    .filter((category) => category?.id)
    .map((category) => ({
      id: String(category.id),
      name: localized(category.nameAr, category.nameEn, locale),
      nameAr: category.nameAr || '',
      nameEn: category.nameEn || '',
    }))
    .filter((category) => category.name);
}

export async function getTopRatedProviders({ signal, locale = 'en' } = {}) {
  const result = await catalogApi.searchProviders(
    { minRating: 1, sort: 'rating', page: 1, limit: 4 },
    { signal },
  );

  return result.providers
    .filter((provider) => provider?.id && provider.fullName && Number(provider.ratingCount) > 0)
    .map((provider) => ({
      id: String(provider.id),
      fullName: provider.fullName,
      photoUrl: provider.photoUrl ?? null,
      yearsOfExperience: Number(provider.yearsOfExperience) || 0,
      ratingAvg: Number(provider.ratingAvg) || 0,
      ratingCount: Number(provider.ratingCount) || 0,
      profession: localized(provider.title?.nameAr, provider.title?.nameEn, locale),
    }));
}

export async function getLandingServices({ signal } = {}) {
  const result = await catalogApi.listServices({ page: 1, limit: 4 }, { signal });
  return result.services;
}

export async function discoverLandingServices({ search, location, categoryId, signal } = {}) {
  const governorate = location?.trim() ? resolveLandingGovernorate(location) : '';

  if (location?.trim() && !governorate) {
    throw new ApiError({
      status: 400,
      code: 'UNSUPPORTED_LOCATION',
      message: 'Choose an Egyptian governorate or a supported district.',
    });
  }

  const result = await catalogApi.listServices(
    {
      q: search?.trim() || undefined,
      governorate: governorate || undefined,
      categoryId: categoryId || undefined,
      page: 1,
      limit: 8,
    },
    { signal },
  );

  return result.services;
}
