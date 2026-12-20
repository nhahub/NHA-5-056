'use strict';
// Card shapes the widget renders (features/assistant/components/cards on the web). Every card is plain JSON, in the
// interface language, with app paths (no locale prefix) for links. Keep the shapes in step with the widget.
//
//   services  { title, items: [{ id, title, subtitle, meta[], imageUrl, href, action }] }
//   providers { title, items: [{ id, name, role, photoUrl, rating, ratingCount, years, place, available, labels[], href, actions[] }] }
//   slots     { title, subtitle, days: [{ label, times: [{ label, prompt }] }], link }
//   list      { title, items: [{ id, title, subtitle, meta[], badge: { label, tone }, href, actions[] }], link }
//   confirm   { actionId, title, lines: [{ label, value }], note, status, expiresAt, editLink }
//   result    { tone, text, link }
//   documents { title, items: [{ title, statusLabel, tone, notes[], action }], link }
//   progress  { title, percent, steps: [{ label, statusLabel, tone }], notes[], links[] }
//   links     { title, items: [{ label, href }] }
//   emergency { title, text, tel, label }
//
// An action is { label, prompt } (sends the prompt as the user's next message) or { label, href } (opens a page).
const { t, formatWhen, formatMoney, nameOf, placeOf } = require('./i18n');

const BOOKING_TONE = {
  pending_provider: 'warning', pending_payment: 'warning', confirmed: 'brand', upcoming: 'brand', provider_on_the_way: 'info',
  arrived: 'info', in_progress: 'info', completed: 'success', provider_rejected: 'neutral', cancelled: 'neutral',
};
const REQUEST_TONE = { open: 'brand', assigned: 'success', cancelled: 'neutral', expired: 'neutral', declined: 'neutral', closed: 'neutral' };
const DOCUMENT_TONE = { approved: 'success', pending_review: 'info', rejected: 'error', missing: 'warning' };

const badge = (locale, group, status, tones) => ({ label: t(locale, `${group}.${status}`), tone: tones[status] || 'neutral' });

const link = (locale, key, href) => ({ label: t(locale, `links.${key}`), href });

const stars = (rating, count) => (rating ? { rating: Math.round(Number(rating) * 10) / 10, ratingCount: count || 0 } : { rating: null, ratingCount: count || 0 });

module.exports = { BOOKING_TONE, REQUEST_TONE, DOCUMENT_TONE, badge, link, stars, t, formatWhen, formatMoney, nameOf, placeOf };
