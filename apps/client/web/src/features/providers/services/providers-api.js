import { catalogApi } from '@/features/service-catalog/services/catalog-api';

/**
 * Re-export the catalog API provider search under the providers feature.
 * All data comes from /api/providers (GET) which returns real approved providers.
 */
export const providersApi = {
  search: catalogApi.searchProviders.bind(catalogApi),
  reviews: catalogApi.getProviderReviews.bind(catalogApi),
};
