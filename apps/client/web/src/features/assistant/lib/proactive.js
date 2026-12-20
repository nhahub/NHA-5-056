/**
 * Pages where the assistant offers help on its own after the user stays a while without moving forward.
 * Each rule: [path pattern, message key in messages/<locale>/assistant.json → proactive.<key>, seconds of stillness].
 * A page that is not listed never shows an offer (except the one greeting per session).
 */
const ID = '[a-f0-9]{24}';

const RULES = {
  patient: [
    [/^\/patient\/dashboard\/?$/, 'dashboard', 25],
    [/^\/patient\/requests\/new\/?$/, 'newRequest', 35],
    [new RegExp(`^/patient/requests/${ID}/?$`), 'requestDetail', 30],
    [/^\/patient\/bookings\/?$/, 'bookings', 40],
    [/^\/patient\/verification(\/.*)?$/, 'verification', 30],
    [/^\/patient\/profile\/?$/, 'profile', 45],
  ],
  provider: [
    [/^\/provider\/?$/, 'providerHome', 30],
    [/^\/provider\/setup(\/.*)?$/, 'setup', 30],
    [/^\/provider\/documents\/?$/, 'documents', 30],
    [/^\/provider\/requests\/?$/, 'requests', 35],
    [/^\/provider\/services\/?$/, 'services', 35],
    [/^\/provider\/visits\/?$/, 'visits', 40],
  ],
};

/** The help offer for a page, or null: { key, idleMs }. */
export function hintFor(role, path) {
  for (const [pattern, key, seconds] of RULES[role] || []) {
    if (pattern.test(path || '')) return { key, idleMs: seconds * 1000 };
  }
  return null;
}
