import { ApiError, apiRequest } from '@/lib/api/client';
import * as adapt from './adapters';
import { PROVIDER_ENDPOINTS as E, REQUEST_ACTIONS } from './provider-endpoints';
import { uploadMultipart } from './upload';

function call(endpoint, { params = [], input } = {}) {
  return apiRequest(endpoint.path(...params), {
    method: endpoint.method,
    body: endpoint.body ? endpoint.body(input ?? {}) : undefined,
  });
}

const notFoundToNull = (error) => {
  if (error instanceof ApiError && error.status === 404) return null;
  throw error;
};

function requireField(result, key) {
  const value = result?.data?.[key];
  if (result?.success !== true || !value || typeof value !== 'object') throw new Error(`Invalid API response: ${key}`);
  return value;
}
function requireList(result, key) {
  const value = requireField(result, key);
  if (!Array.isArray(value)) throw new Error(`Invalid API list: ${key}`);
  return value;
}

/** Browser-side calls for the provider area (TanStack Query hooks use these). */
export const providerApi = {
  /** null when the provider hasn't created a profile yet (the API answers 404). */
  async myProfile() {
    try {
      return adapt.adaptMyProfile(await call(E.myProfile));
    } catch (error) {
      return notFoundToNull(error);
    }
  },
  async professions() {
    return adapt.adaptProfessions(await call(E.professions));
  },
  async saveProfile(values) {
    return adapt.adaptMyProfile(await call(E.saveProfile, { input: values }));
  },
  async updateProfile(values) {
    return adapt.adaptMyProfile(await call(E.updateProfile, { input: values }));
  },
  async setAvailable(isAvailable) {
    const result = await call(E.setAvailable, { input: { isAvailable } });
    return result.data;
  },
  async uploadPhoto(file, options) {
    return adapt.adaptMyProfile(await uploadMultipart(E.uploadPhoto.path(), { [E.uploadPhoto.field]: file }, options));
  },

  async requirements() {
    return adapt.adaptRequirements(await call(E.requirements));
  },
  async smartDocumentConfig() {
    const result = await apiRequest('/documents/smart/config');
    return result?.data?.enabled === true ? result.data : false;
  },
  async smartDocumentStatus() {
    const result = await apiRequest('/documents/smart/status');
    return result?.data || [];
  },
  async smartDocumentPreflight(file, options) {
    const result = await uploadMultipart('/documents/smart/preflight', { consent: 'true', file }, options);
    return result?.data;
  },
  uploadDocument({ type, file, expiresAt, replaceDocumentId, missingOnly, advisoryConsent }, options) {
    return uploadMultipart(E.uploadDocument.path(), { documentType: type, expiresAt, replaceDocumentId, ...(missingOnly ? { missingOnly: 'true' } : {}), ...(advisoryConsent ? { advisoryConsent: 'true' } : {}), [E.uploadDocument.field]: file }, options);
  },
  deleteDocument(id) {
    return call(E.deleteDocument, { params: [id] });
  },
  /** Opens through the same-origin rewrite, so the session cookie authorizes the stream. */
  documentUrl(id) {
    return `/api/v1${E.documentFile.path(id)}`;
  },

  /** { providerApproved, application } — application is null before the first submission. */
  async applicationStatus() {
    try {
      return adapt.adaptApplicationStatus(await call(E.applicationStatus));
    } catch (error) {
      return notFoundToNull(error) ?? { providerApproved: false, application: null };
    }
  },
  /** Interviews and practical exams; an empty list when none is scheduled (or the route isn't there yet). */
  async assessments() {
    try {
      return adapt.adaptAssessments(await call(E.assessments));
    } catch (error) {
      return notFoundToNull(error) ?? { applicationStatus: null, items: [] };
    }
  },
  async submitApplication(values) {
    return adapt.adaptApplicationStatus(await call(E.submitApplication, { input: values }));
  },

  async verification() {
    const result = await call(E.verification);
    if (!result?.data?.verification) throw new Error('Invalid verification response');
    return result.data.verification;
  },
  async confirmInterview(id) { return (await call(E.confirmInterview, { params: [id] })).data.interview; },
  async rescheduleInterview({ id, reason, preferredTimes }) { return (await call(E.rescheduleInterview, { params: [id], input: { reason, preferredTimes } })).data.interview; },
  async myServices() { return providerApi.approvedServices(); },
  async categories() { return providerApi.catalogCategories(); },
  async availableServices(filters = {}, signal) {
    const result = await apiRequest(E.availableServices.path(), { query: filters, signal });
    const data = result?.data;
    if (result?.success !== true || !Array.isArray(data?.items) || !Number.isFinite(data.total)) throw new Error('Invalid service catalog response');
    return data;
  },
  async availableService(id, signal) { return requireField(await apiRequest(E.availableService.path(id), { signal }), 'service'); },
  async approvedServices(signal) { return requireList(await apiRequest(E.myServices.path(), { signal }), 'services'); },
  async catalogCategories(signal) { return requireList(await apiRequest(E.serviceCategories.path(), { signal }), 'categories'); },
  async myServiceApplications(status, signal) { return requireList(await apiRequest(E.serviceApplications.path(), { query: { status }, signal }), 'applications'); },
  async serviceApplication(id, signal) { return requireField(await apiRequest(E.serviceApplication.path(id), { signal }), 'application'); },
  async applyForService(values) { return requireField(await apiRequest(E.serviceApplications.path(), { method: 'POST', body: values }), 'application'); },
  async uploadServiceDocument({ catalogId, requirementKey, file, expiresAt, advisoryConsent }, options) {
    return requireField(await uploadMultipart(E.uploadServiceDocument.path(catalogId, requirementKey), { file, expiresAt, ...(advisoryConsent ? { advisoryConsent: 'true' } : {}) }, options), 'service');
  },
  async replaceApplicationDocument({ applicationId, requirementKey, file, expiresAt, advisoryConsent }, options) {
    return requireField(await uploadMultipart(E.replaceApplicationDocument.path(applicationId, requirementKey), { file, expiresAt, ...(advisoryConsent ? { advisoryConsent: 'true' } : {}) }, options), 'application');
  },
  async respondServiceInfo(id, response) { return requireField(await apiRequest(E.serviceInfo.path(id), { method: 'POST', body: { response } }), 'application'); },
  async myPracticalAssessments(signal) { return requireList(await apiRequest(E.practicalAssessments.path(), { signal }), 'assessments'); },
  async confirmPractical(id) { return requireField(await apiRequest(E.confirmPractical.path(id), { method: 'POST' }), 'exam'); },
  async reschedulePractical(id, values) { return requireField(await apiRequest(E.reschedulePractical.path(id), { method: 'POST', body: values }), 'exam'); },

  /** { available, reason?, careInfo? }: the patient's shared care details for an active visit */
  async careInfo(id, signal) {
    const result = await apiRequest(E.careInfo.path(id), { signal });
    const data = result?.data;
    if (result?.success !== true || !data || typeof data.available !== 'boolean') throw new Error('Invalid API response: care-info');
    return adapt.adaptCareInfo(data);
  },

  async myRequests() {
    return adapt.adaptRequests(await call(E.myRequests));
  },
  async requestDetails(id) {
    try {
      return adapt.adaptRequestResult(await call(E.requestDetails, { params: [id] }));
    } catch (error) {
      return notFoundToNull(error);
    }
  },
  async updateRequestStatus(id, status, reason) {
    if (status === REQUEST_ACTIONS.accept || status === REQUEST_ACTIONS.decline) {
      const action = status === REQUEST_ACTIONS.accept ? 'accept' : 'reject';
      return adapt.adaptRequestResult(await call(E.respondRequest, { params: [id, action], input: { action, reason } }));
    }
    if (status === REQUEST_ACTIONS.cancel) {
      return adapt.adaptRequestResult(await call(E.cancelRequest, { params: [id], input: { reason } }));
    }
    return adapt.adaptRequestResult(await call(E.updateRequestStatus, { params: [id, status], input: { status, notes: reason } }));
  },
  /** → { summary } — the server answers with the in-progress summary itself (older builds wrapped it). */
  async verifyVisitStart(id, credential) {
    const result = await call(E.verifyVisitStart, { params: [id], input: credential });
    const summary = result?.data?.summary ?? result?.data;
    if (result?.success !== true || summary?.status !== 'in_progress') {
      throw new Error('Invalid visit-start verification response');
    }
    return { summary };
  },
};
