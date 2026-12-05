import { cairoLocalInstant } from '../provider/lib/schedule.mjs';

export const OFFER_STATES = ['sent','accepted','rejected','withdrawn','locked','closed'];
export const deliveryKeys = { home:'home', home_visit:'home', clinic:'clinic', clinic_visit:'clinic', online:'online', teleconsultation:'online' };

// Validate against applyToRequest; the server remains authoritative for availability and expiry.
export function prepareOffer(fields, request, now = Date.now()) {
  const price = Number(fields.price), durationMinutes = Number(fields.duration);
  if (String(fields.price).trim() === '' || !Number.isFinite(price) || price <= 0) return { error:'INVALID_PRICE' };
  if (price < (request.minPriceSnapshot ?? 0)) return { error:'PRICE_TOO_LOW' };
  if (!Number.isInteger(durationMinutes) || durationMinutes < 15) return { error:'INVALID_DURATION' };
  if (typeof fields.message !== 'string' || fields.message.length > 2000) return { error:'VALIDATION_ERROR' };
  const at = fields.mode === 'preferred' ? request.preferredTime?.from : cairoLocalInstant(fields.date, fields.time);
  const instant = at ? new Date(at) : null;
  if (!instant || !Number.isFinite(instant.getTime())) return { error:'INVALID_TIME_FORMAT' };
  if (instant.getTime() < now + 7200000) return { error:'TIME_TOO_SOON' };
  if (request.preferredTime?.to && (instant < new Date(request.preferredTime.from) || instant > new Date(request.preferredTime.to))) return { error:'TIME_OUTSIDE_RANGE' };
  if (request.status !== 'open') return { error:'REQUEST_NOT_OPEN' };
  if (request.expiresAt && Date.parse(request.expiresAt) <= now) return { error:'REQUEST_EXPIRED' };
  return { body:{ price, availableAt:instant.toISOString(), durationMinutes, message:fields.message.trim() } };
}
