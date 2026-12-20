import { ApiError, apiRequest } from '@/lib/api/client';
export async function listNotifications(query,signal){const r=await apiRequest('/notifications',{query,signal});if(r?.success!==true||!Array.isArray(r.data)||!Number.isInteger(r.unreadCount)||!r.pagination)throw new ApiError({code:'INVALID_RESPONSE',message:'Invalid notifications response.'});return r;}
export async function markNotifications(id){return apiRequest(id?`/notifications/${encodeURIComponent(id)}/read`:'/notifications/read-all',{method:'PATCH'});}
export async function notificationChanges(since,signal){const r=await apiRequest('/notifications/changes',{query:since?{since}:undefined,signal});if(r?.success!==true||! /^[a-f0-9]{64}$/.test(r.data?.revision||''))throw new Error('Invalid notification cursor');return r.data;}
