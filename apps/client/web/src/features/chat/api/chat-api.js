import { ApiError, apiRequest } from '@/lib/api/client';
const id = value => encodeURIComponent(value);
const path = cid => `/chat/conversations/${id(cid)}`;
function valid(result, predicate) {
  if (result?.success !== true || !predicate(result.data)) throw new ApiError({status:200, code:'INVALID_RESPONSE', message:'Invalid messaging response.'});
  return result.data;
}
const conversation = data => !!data?.conversation?.id && typeof data.conversation.canSend === 'boolean';
export const chatApi = {
  async inbox(query, signal) { return valid(await apiRequest('/chat/conversations',{query,signal}), d=>Array.isArray(d?.conversations)&&d.conversations.every(c=>c?.id&&typeof c.canSend==='boolean')&&Number.isInteger(d.pagination?.pages)); },
  async conversation(cid,signal) { return valid(await apiRequest(path(cid),{signal}),conversation).conversation; },
  async byBooking(bookingId,signal) {return valid(await apiRequest(`/chat/by-booking/${id(bookingId)}`,{signal}),conversation).conversation;},
  async messages(cid,before,signal) {return valid(await apiRequest(`${path(cid)}/messages`,{query:{...(before?{before}:{}),limit:50},signal}),d=>Array.isArray(d?.messages)&&d.messages.every(m=>m?.id&&typeof m.body==='string')&&typeof d.hasMore==='boolean');},
  async send(cid,body,clientMessageId) {return valid(await apiRequest(`${path(cid)}/messages`,{method:'POST',body:{body,clientMessageId}}),d=>!!d?.message?.id).message;},
  async receipt(cid,messageIds,read,signal) {return valid(await apiRequest(`${path(cid)}/${read?'read':'delivered'}`,{method:'POST',body:{messageIds},signal}),d=>d?.ok===true);},
  async unread(signal) {return valid(await apiRequest('/chat/unread-count',{signal}),d=>Number.isInteger(d?.unread)&&d.unread>=0).unread;},
  async changes(since,signal) {return valid(await apiRequest('/chat/changes',{query:since?{since}:undefined,signal}),d=>typeof d?.revision==='string'&&/^[a-f0-9]{64}$/.test(d.revision)&&typeof d.changed==='boolean');},
};
