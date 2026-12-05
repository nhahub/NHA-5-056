import { ApiError, apiRequest } from '@/lib/api/client';

function invalid() {
  return new ApiError({ status: 200, code: 'INVALID_RESPONSE', message: 'Invalid follow response.' });
}
function isState(value) {
  return typeof value?.providerId === 'string' && typeof value.isFollowing === 'boolean' &&
    (value.followerCount === null || (Number.isInteger(value.followerCount) && value.followerCount >= 0));
}
export const followApi = {
  async states(ids, { signal } = {}) {
    const res = await apiRequest('/patient/following/status', { query: { ids: ids.join(',') }, signal });
    const states = res?.data?.states;
    if (res?.success !== true || !Array.isArray(states) || !states.every(isState) || ids.some(id => !states.some(state => state.providerId === id))) throw invalid();
    return states;
  },
  async list(page, { signal } = {}) {
    const res = await apiRequest('/patient/following', { query: { page, limit: 12 }, signal });
    if (res?.success !== true || !Array.isArray(res?.data?.providers) || !Number.isInteger(res.total) || res.total < 0) throw invalid();
    return res;
  },
  async set(providerId, following) {
    const res = await apiRequest(`/patient/following/${encodeURIComponent(providerId)}`, { method: following ? 'PUT' : 'DELETE' });
    if (res?.success !== true || !isState(res?.data) || res.data.providerId !== providerId) throw invalid();
    return res.data;
  },
};
