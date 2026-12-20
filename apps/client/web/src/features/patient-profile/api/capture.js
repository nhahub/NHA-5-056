import { apiRequest } from '@/lib/api/client';
import { uploadMultipart } from '@/lib/api/upload';
const path = role => role === 'provider' ? '/provider-applications/identity/capture' : '/patient/verification/capture';
const headers = ({ captureId, secret }) => ({ 'x-capture-id': captureId, 'x-capture-secret': secret });
export const createCapture = async (role = 'patient') => (await apiRequest(`${path(role)}/sessions`, { method: 'POST', body: {} })).data;
export const captureStatus = async (id, signal, role = 'patient') => (await apiRequest(`${path(role)}/sessions/${id}`, { signal })).data;
export const cancelCapture = async (id, role = 'patient') => (await apiRequest(`${path(role)}/sessions/${id}`, { method: 'DELETE' })).data;
export const inspectCapture = async (credentials, signal, role = 'patient') => (await apiRequest(`${path(role)}/inspect`, { method: 'POST', body: {}, headers: headers(credentials), signal })).data;
export const uploadCapture = async (credentials, file, signal, role = 'patient') => (await uploadMultipart(`${path(role)}/upload`, { file }, { headers: { ...headers(credentials), 'x-capture-consent': 'true' }, signal })).data;

export const getAssistance = async role => (await apiRequest(`${path(role)}/assistance`)).data;
export const requestAssistance = async role => (await apiRequest(`${path(role)}/assistance`, {method:'POST',body:{}})).data;
export const cancelAssistance = async (revision,role) => (await apiRequest(`${path(role)}/assistance/cancel`, {method:'POST',body:{revision}})).data;
