// Direct requests on the provider side: where one stands, and how long is left to answer it.

/** awaiting | countered | assigned | declined (by the provider) | declinedByPatient | expired | cancelled */
export function directProviderState(request) {
  if (request.status === 'assigned' || request.bookingId) return 'assigned';
  if (request.status === 'open') return request.counterPending ? 'countered' : 'awaiting';
  if (request.status === 'declined') return request.providerResponse?.action === 'declined' ? 'declined' : 'declinedByPatient';
  return request.status === 'cancelled' ? 'cancelled' : 'expired';
}

/** "in 3 hours" / "خلال 3 ساعات" until `until` (minutes under 90, hours under 48, then days); null once passed. */
export function timeLeft(until, now, locale) {
  const ms = new Date(until).getTime() - now;
  if (!now || !Number.isFinite(ms) || ms <= 0) return null;
  const minutes = Math.max(1, Math.floor(ms / 60_000));
  const format = new Intl.RelativeTimeFormat(locale, { numeric: 'always' });
  if (minutes < 90) return { text: format.format(minutes, 'minute'), urgent: minutes <= 60 };
  const hours = Math.floor(minutes / 60);
  if (hours < 48) return { text: format.format(hours, 'hour'), urgent: false };
  return { text: format.format(Math.floor(hours / 24), 'day'), urgent: false };
}
