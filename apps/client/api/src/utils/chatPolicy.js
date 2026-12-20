const { httpError, isObjectId } = require('./httpError');
const ACTIVE_CHAT_STATUSES = Object.freeze(['confirmed','upcoming','provider_on_the_way','arrived','in_progress']);
const HISTORICAL_CHAT_STATUSES = Object.freeze(['completed','cancelled','provider_rejected']);
const canSend = booking => ACTIVE_CHAT_STATUSES.includes(booking?.status);
const wasConfirmed = booking => canSend(booking) || booking?.status === 'completed' || (booking?.bookingType === 'from_offer' && booking?.paymentMethod !== 'visa_simulation') || !!booking?.statusHistory?.some(x => ACTIVE_CHAT_STATUSES.includes(x.from) || ACTIVE_CHAT_STATUSES.includes(x.to));
function participantField(user) {
  if (!['patient','provider'].includes(user?.role) || !isObjectId(user?._id)) throw httpError(403,'Chat is only available to booking participants.','FORBIDDEN');
  return `${user.role}UserId`;
}
const sameId = (a,b) => a != null && b != null && String(a) === String(b);
function assertParticipant(user, conversation, booking) {
  const field = participantField(user);
  if (!conversation || !booking || !sameId(conversation.bookingId,booking._id) || !sameId(booking[field],user._id) || !sameId(conversation[field],user._id) || !sameId(conversation.patientUserId,booking.patientUserId) || !sameId(conversation.providerUserId,booking.providerUserId)) throw httpError(404,'Conversation not found.','NOT_FOUND');
  if (!canSend(booking) && !HISTORICAL_CHAT_STATUSES.includes(booking.status)) throw httpError(409,'Chat is not available for this booking.','CHAT_UNAVAILABLE');
  return user.role;
}
function receiptIds(value) {
  if (!Array.isArray(value) || value.length < 1 || value.length > 100 || value.some(id=>!isObjectId(id))) throw httpError(400,'Provide 1 to 100 message IDs.','VALIDATION_ERROR');
  return [...new Set(value.map(String))];
}
function validateClientId(value) {
  if (value == null) return null; // compatibility with old API consumers
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) throw httpError(400,'Invalid message reference.','VALIDATION_ERROR');
  return value.toLowerCase();
}

// Cursor includes the persisted ordinal, not client clock time. Legacy messages have null sequence.
function cursorFilter(cursor, forward) {
  const op=forward?'$gt':'$lt';
  if (Number.isInteger(cursor.sequence) && cursor.sequence > 0) {
    return {$or:[{sequence:{[op]:cursor.sequence}},{sequence:cursor.sequence,_id:{[op]:cursor._id}},...(!forward?[{sequence:null}]:[])]};
  }
  return forward?{$or:[{sequence:null,_id:{$gt:cursor._id}},{sequence:{$gt:0}}]}:{sequence:null,_id:{$lt:cursor._id}};
}
module.exports={ACTIVE_CHAT_STATUSES,HISTORICAL_CHAT_STATUSES,canSend,wasConfirmed,participantField,sameId,assertParticipant,receiptIds,validateClientId,cursorFilter};
