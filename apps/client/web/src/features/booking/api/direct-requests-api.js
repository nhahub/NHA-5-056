import { ApiError, apiRequest } from '@/lib/api/client';

// Direct requests a patient sent to THIS provider (Client API: /api/provider/direct-requests).
const id = (value) => encodeURIComponent(value);
const invalid = () => new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Invalid direct requests response.' });
const data = (response, valid) => {
  if (response?.success !== true || !valid(response.data)) throw invalid();
  return response.data;
};

export const directRequestsApi = {
  async list({ scope = 'open', page = 1, limit = 20 } = {}, signal) {
    return data(
      await apiRequest('/provider/direct-requests', { query: { scope, page, limit }, signal }),
      (d) => Array.isArray(d?.requests) && Number.isInteger(d?.pagination?.total) && Number.isInteger(d?.counts?.open),
    );
  },
  async detail(requestId, signal) {
    return data(await apiRequest(`/provider/direct-requests/${id(requestId)}`, { signal }), (d) => Boolean(d?.request?.id)).request;
  },
  async accept(requestId, body) {
    return data(await apiRequest(`/provider/direct-requests/${id(requestId)}/accept`, { method: 'POST', body }), (d) => Boolean(d?.booking?.id));
  },
  async counter(requestId, body) {
    return data(await apiRequest(`/provider/direct-requests/${id(requestId)}/counter`, { method: 'POST', body }), (d) => Boolean(d?.offer?.id));
  },
  async decline(requestId, body) {
    return data(await apiRequest(`/provider/direct-requests/${id(requestId)}/decline`, { method: 'POST', body }), (d) => d?.request?.status === 'declined');
  },
  async withdrawOffer(offerId) {
    return data(await apiRequest(`/provider/offers/${id(offerId)}/withdraw`, { method: 'PATCH', body: {} }), (d) => d?.offer?.status === 'withdrawn');
  },
};
