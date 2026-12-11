import { ApiError, apiRequest } from '@/lib/api/client';

function requireData(response, valid) {
  if (response?.success !== true || !valid(response.data)) throw new ApiError({ status: 502, code: 'INVALID_RESPONSE' });
  return response.data;
}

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

export const requestsApi = {
  async listMyRequests(filters = {}, signal) {
    const data = requireData(await apiRequest(`/requests${buildQuery(filters)}`, { signal }), d => Array.isArray(d?.requests) && Number.isFinite(d?.pagination?.total));
    return {
      requests: data.requests,
      total: data.pagination.total,
      page: data.pagination.page,
      limit: data.pagination.limit,
    };
  },

  async detail(id, signal) {
    return requireData(await apiRequest(`/requests/${encodeURIComponent(id)}`, { signal }), d => String(d?.request?.id) === String(id));
  },
  async offers(id, signal) {
    return requireData(await apiRequest(`/requests/${encodeURIComponent(id)}/offers`, { signal }), d => String(d?.request?.id) === String(id) && Array.isArray(d?.offers) && typeof d.request.acceptingOffers === 'boolean' && d.offers.every(o => o?.id && typeof o.selectable === 'boolean'));
  },
  async offer(id, offerId, signal) {
    return requireData(await apiRequest(`/requests/${encodeURIComponent(id)}/offers/${encodeURIComponent(offerId)}`, { signal }), d => String(d?.offer?.id) === String(offerId) && typeof d.offer.selectable === 'boolean');
  },
  async select(id, offerId) {
    return requireData(await apiRequest(`/requests/${encodeURIComponent(id)}/select`, { method: 'POST', body: { offerId } }), d => String(d?.request?.id) === String(id) && String(d.request.assignedOfferId) === String(offerId) && Boolean(d.request.bookingId) && d.request.status === 'assigned');
  },
  async createPublicRequest(payload) {
    return requireData(await apiRequest('/requests', { method: 'POST', body: payload }), d => Boolean(d?.request?._id || d?.request?.id)).request;
  },

  async createDirectRequest(payload) {
    return requireData(await apiRequest('/requests/direct', { method: 'POST', body: payload }), d => Boolean(d?.request?._id || d?.request?.id) && d.request.type === 'direct').request;
  },
  /** Decline the chosen provider's counter-proposal on a direct request. */
  async declineOffer(id, offerId) {
    return requireData(await apiRequest(`/requests/${encodeURIComponent(id)}/offers/${encodeURIComponent(offerId)}/decline`, { method: 'POST', body: {} }), d => String(d?.request?.id) === String(id) && d.request.status === 'declined').request;
  },

  async cancelRequest(id, reason) {
    const res = await apiRequest(`/requests/${encodeURIComponent(id)}/cancel`, {
      method: 'POST',
      body: reason ? { reason } : {},
    });
    return requireData(res, d => String(d?.request?._id || d?.request?.id) === String(id) && d.request.status === 'cancelled').request;
  },
};
