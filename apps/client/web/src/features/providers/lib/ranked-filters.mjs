/**
 * Filters for provider lists ranked for a signed-in patient (GET /patient/providers and
 * GET /patient/services/:id/providers). Pure helpers, shared by the views and the tests.
 */

export const RANKED_SORTS = Object.freeze(['best_match', 'nearest', 'rating', 'experience']);
export const RATING_FLOORS = Object.freeze(['3', '4', '4.5']);
export const EXPERIENCE_FLOORS = Object.freeze(['2', '5', '10']);

export const DEFAULT_RANKED_FILTERS = Object.freeze({
  sort: 'best_match',
  governorate: '',
  providerTypeId: '',
  minRating: '',
  minExperience: '',
  available: false,
});

/** Keep only values the API accepts; anything unknown falls back to the default */
export function cleanRankedFilters(input = {}) {
  const value = { ...DEFAULT_RANKED_FILTERS };
  if (RANKED_SORTS.includes(input.sort)) value.sort = input.sort;
  if (typeof input.governorate === 'string') value.governorate = input.governorate;
  if (typeof input.providerTypeId === 'string' && /^[a-f0-9]{24}$/i.test(input.providerTypeId)) value.providerTypeId = input.providerTypeId;
  if (RATING_FLOORS.includes(String(input.minRating ?? ''))) value.minRating = String(input.minRating);
  if (EXPERIENCE_FLOORS.includes(String(input.minExperience ?? ''))) value.minExperience = String(input.minExperience);
  value.available = input.available === true || input.available === 'true';
  return value;
}

/** The query string values for the API: empty filters are left out */
export function rankedQuery(filters, extra = {}) {
  const value = cleanRankedFilters(filters);
  return {
    sort: value.sort,
    governorate: value.governorate || undefined,
    providerTypeId: value.providerTypeId || undefined,
    minRating: value.minRating || undefined,
    minExperience: value.minExperience || undefined,
    available: value.available ? 'true' : undefined,
    ...extra,
  };
}

/** How many filters (not counting the sort) narrow the list */
export function activeFilterCount(filters) {
  const value = cleanRankedFilters(filters);
  return [value.governorate, value.providerTypeId, value.minRating, value.minExperience, value.available].filter(Boolean).length;
}
