import { ApiError, apiRequest } from '@/lib/api/client';

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      qs.set(key, String(value));
    }
  });
  const text = qs.toString();
  return text ? `?${text}` : '';
}

function field(res, key, list = true) {
  const value = res?.data?.[key];
  if (res?.success !== true || (list ? !Array.isArray(value) : !value || typeof value !== 'object')) throw new ApiError({status:200,code:'INVALID_RESPONSE',message:'Invalid catalog response.'});
  return value;
}
export const catalogApi = {
  async listCategories({signal} = {}) {
    const res = await apiRequest('/catalog/categories',{signal});
    return field(res,'categories');
  },

  async listServices(filters = {}, {signal} = {}) {
    const res = await apiRequest(`/catalog/services${buildQuery(filters)}`, {signal});
    return {
      services: field(res,'services'),
      total: res?.total ?? 0,
      page: res?.page ?? 1,
      limit: res?.limit ?? 20,
    };
  },

  async getService(idOrCode, {signal} = {}) {
    const res = await apiRequest(`/catalog/services/${encodeURIComponent(idOrCode)}`, {signal});
    return field(res,'service',false);
  },

  async listServiceProviders(idOrCode, filters = {}, {signal} = {}) {
    const res = await apiRequest(`/catalog/services/${encodeURIComponent(idOrCode)}/providers${buildQuery(filters)}`, {signal});
    return {
      providers: field(res,'providers'),
      total: res?.total ?? 0,
      page: res?.page ?? 1,
      limit: res?.limit ?? 20,
    };
  },

  /** GET /api/providers — search all approved providers across the platform */
  async searchProviders(filters = {}, {signal} = {}) {
    const res = await apiRequest(`/providers${buildQuery(filters)}`, {signal});
    return {
      providers: field(res,'providers'),
      total: res?.total ?? 0,
      page: res?.page ?? 1,
      limit: res?.limit ?? 20,
    };
  },

  /** GET /api/providers/:id/reviews — paginated public reviews for a provider */
  async getProviderReviews(providerId, filters = {}, {signal} = {}) {
    const res = await apiRequest(`/providers/${encodeURIComponent(providerId)}/reviews${buildQuery(filters)}`, {signal});
    return {
      reviews: field(res,'reviews'),
      ratingAvg: res?.data?.ratingAvg ?? null,
      ratingCount: res?.data?.ratingCount ?? 0,
      distribution: res?.data?.distribution ?? {},
      total: res?.total ?? 0,
      page: res?.page ?? 1,
      limit: res?.limit ?? 10,
    };
  },
};
