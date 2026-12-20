import { ApiError, apiRequest } from '@/lib/api/client';
const id = value => encodeURIComponent(value);
const query = ({ page = 1, limit = 20, scope } = {}) => `?${new URLSearchParams({ page: String(page), limit: String(limit), ...(scope ? { scope } : {}) })}`;
const bookingBase = role => role === 'provider' ? '/provider/bookings' : '/bookings';
const invalidScheduleResponse = () => new ApiError({status:200,code:'INVALID_RESPONSE',message:'Invalid schedule API response.'});
function schedulePage(data, field) {
  const pagination=data?.pagination;
  if (!Array.isArray(data?.[field]) || !Number.isInteger(pagination?.pages) || pagination.pages < 0 || !Number.isInteger(pagination?.total) || pagination.total < 0 || data[field].some(row=>!(row?.id ?? row?._id))) throw invalidScheduleResponse();
  return data;
}
export const bookingApi = {
  async scheduleRequests(filters, signal) { const result=await apiRequest('/marketplace/requests', { query: filters, signal }); if(result?.success!==true) throw invalidScheduleResponse(); return schedulePage(result.data,'requests'); },
  async scheduleBookings(filters, signal) { const result = await apiRequest('/provider/bookings', { query: filters, signal }); if(result?.success!==true) throw invalidScheduleResponse(); return schedulePage({ bookings: result.data, pagination: result.pagination },'bookings'); },
  async proposeTime(bookingId, scheduledAt) { return (await apiRequest(`/provider/bookings/${id(bookingId)}/propose-time`, { method: 'POST', body: { scheduledAt } })).data; },
  async requestDetail(requestId, signal) { const result=await apiRequest(`/marketplace/requests/${id(requestId)}`, { signal }); if(result?.success!==true || !result.data?.request?.id || typeof result.data.alreadyApplied!=='boolean') throw invalidScheduleResponse(); return result.data; },
  async list(role, filters) { return apiRequest(`${bookingBase(role)}${query(filters)}`); },
  async detail(role, bookingId) { return (await apiRequest(`${bookingBase(role)}/${id(bookingId)}`)).data; },
  async generateVisitStartChallenge(bookingId) {
    const result = await apiRequest(`/bookings/${id(bookingId)}/visit-verification/start-challenge`, { method: 'POST' });
    const data = result?.data;
    if (result?.success !== true || data?.action !== 'start' || typeof data.token !== 'string' || !/^\d{6}$/.test(data.code) || !Number.isFinite(Date.parse(data.expiresAt))) {
      throw new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Invalid visit verification response.' });
    }
    return data;
  },
  /** Small live read for the QR wait and the visit timer: status, times and server-measured elapsed seconds. */
  async visitStatus(role, bookingId, signal) {
    const result = await apiRequest(`${bookingBase(role)}/${id(bookingId)}/visit-status`, { signal });
    const data = result?.data;
    if (result?.success !== true || typeof data?.status !== 'string') {
      throw new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Invalid visit status response.' });
    }
    return data;
  },
  async completeVisit(bookingId) {
    const result = await apiRequest(`/provider/bookings/${id(bookingId)}/complete`, { method: 'PATCH' });
    if (result?.success !== true || result.data?.status !== 'completed') {
      throw new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Invalid visit completion response.' });
    }
    return result.data;
  },
  async reportVisitProblem(bookingId, reason) {
    return (await apiRequest(`/bookings/${id(bookingId)}/report-problem`, { method: 'POST', body: { reason } })).data;
  },
  async feed(filters, signal) { return bookingApi.scheduleRequests(filters, signal); },
  async marketplaceServices(signal) { const r=await apiRequest('/provider/services/approved',{signal}); if(r?.success!==true || !Array.isArray(r.data?.services)) throw invalidScheduleResponse(); return r.data.services; },
  async applications(filters, signal) { const r=await apiRequest('/marketplace/applications',{query:filters,signal}); if(r?.success!==true) throw invalidScheduleResponse(); return schedulePage(r.data,'applications'); },
  async applicationDetail(applicationId, signal) { const r=await apiRequest(`/marketplace/applications/${id(applicationId)}`,{signal}); if(r?.success!==true || !r.data?.id) throw invalidScheduleResponse(); return r.data; },
  async apply(requestId, body) { const r=await apiRequest(`/marketplace/requests/${id(requestId)}/apply`, { method: 'POST', body }); if(r?.success!==true || !r.data?.offer?._id) throw invalidScheduleResponse(); return r.data; },
};
