'use strict';
// Tools both roles have, and helpers the role tools share.
const { httpError, isObjectId } = require('../../utils/httpError');
const { cairoParts, fromCairoLocal } = require('../../utils/cairoTime');
const { t, link } = require('../cards');

// ---------- helpers ----------

/** A user-facing problem the model should explain (400 with a code). */
const problem = (code, message, details) => httpError(400, message, code, details ? { details } : {});

const requireId = (value, what) => {
  if (!isObjectId(value)) throw problem('INVALID_ID', `Unknown ${what}. Use an id from your last tool results, or look it up again.`);
  return String(value);
};

const truncate = (text, max) => {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
};

const firstName = (fullName) => String(fullName || '').trim().split(/\s+/)[0] || '';

/** "YYYY-MM-DD" of today (+days) in Egypt. */
function cairoDate(offsetDays = 0, now = new Date()) {
  const today = cairoParts(now).date;
  const [y, m, d] = today.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + offsetDays)).toISOString().slice(0, 10);
}

const MIN_LEAD_MS = 2 * 60 * 60 * 1000;

/** The visit moment from a date and a time in Egypt, at least two hours from now. */
function readVisitTime(date, time) {
  const at = fromCairoLocal(date, time);
  if (!at) throw problem('INVALID_TIME', 'Invalid date or time. Use YYYY-MM-DD and HH:mm (24h), Egypt time.');
  if (at.getTime() < Date.now() + MIN_LEAD_MS) throw problem('TIME_TOO_SOON', 'Visits need at least 2 hours\' notice. Ask for a later time.');
  return at;
}

// ---------- pages ----------

const PAGES = {
  patient: {
    dashboard: ['/patient/dashboard', 'dashboard'], bookings: ['/patient/bookings', 'bookings'], requests: ['/patient/requests', 'requests'],
    new_request: ['/patient/requests/new', 'newRequest'], profile: ['/patient/profile', 'profile'], verification: ['/patient/verification', 'verification'],
    payments: ['/patient/payments', 'payments'], messages: ['/patient/messages', 'messages'], notifications: ['/patient/notifications', 'notifications'],
    reviews: ['/patient/reviews', 'reviews'], services: ['/services', 'servicePage'],
  },
  provider: {
    dashboard: ['/provider', 'dashboard'], visits: ['/provider/visits', 'visits'], requests: ['/provider/requests', 'marketplace'],
    services: ['/provider/services', 'services'], documents: ['/provider/documents', 'documents'], setup: ['/provider/setup', 'setup'],
    availability: ['/provider/availability', 'availability'], wallet: ['/provider/wallet', 'wallet'], messages: ['/provider/messages', 'messages'],
    notifications: ['/provider/notifications', 'notifications'], reviews: ['/provider/reviews', 'reviews'], assessments: ['/provider/assessments', 'assessments'],
    profile: ['/provider/profile', 'profile'],
  },
};

function tools({ z, define, role, locale, turn }) {
  const pages = PAGES[role];
  const names = Object.keys(pages);
  return [
    define('emergency_help', {
      description:
        'Show the emergency card with the button that calls the ambulance (123). Call it first, before anything else, for any danger sign ' +
        'in a message, a voice note or a photo.',
      input: z.object({}),
      run: async () => {
        turn.card({ type: 'emergency', title: t(locale, 'emergency.title'), tel: '123', label: t(locale, 'emergency.call') });
        return { shown: 'emergency card' };
      },
    }),
    define('open_page', {
      description:
        'Show the user a button that opens a page of the app. Use it for what is done on a page (payments, wallet, profile editing, identity camera check, ' +
        'notifications, messages, working hours) or when the user asks where something is.',
      input: z.object({
        pages: z.array(z.enum(names)).min(1).max(3).describe('The pages to link, most relevant first.'),
      }),
      run: async ({ pages: wanted }) => {
        const items = [...new Set(wanted)].map((key) => link(locale, pages[key][1], pages[key][0]));
        turn.card({ type: 'links', items });
        return { shown: 'links card', pages: wanted };
      },
    }),
  ];
}

module.exports = { tools, problem, requireId, truncate, firstName, cairoDate, readVisitTime, MIN_LEAD_MS, PAGES, t };
