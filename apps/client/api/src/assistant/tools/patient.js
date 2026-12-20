'use strict';
// Patient tools: find a service and a provider, see free times, prepare a booking request (confirmed by the user),
// follow bookings, requests and offers, and see what the account still needs.
const ProviderProfile = require('../../models/ProviderProfile');
const PatientProfile = require('../../models/PatientProfile');
const { Booking } = require('../../models/Booking');
const catalog = require('../../services/catalog.service');
const matching = require('../../services/matching.service');
const eligibility = require('../../services/providerEligibility.service');
const { fromCairoLocal, cairoParts } = require('../../utils/cairoTime');
const { toGovernorateKey } = require('../../utils/governorates');
const { createAction } = require('../actions');
const { t, link, badge, stars, formatWhen, formatMoney, nameOf, placeOf, BOOKING_TONE, REQUEST_TONE, DOCUMENT_TONE } = require('../cards');
const { formatDay, formatTime } = require('../i18n');
const { problem, requireId, truncate, cairoDate, readVisitTime, MIN_LEAD_MS } = require('./shared');

// ---------- the catalog (small, read often): cached for a minute ----------
let catalogCache = { at: 0, items: [] };
async function liveServices() {
  if (Date.now() - catalogCache.at < 60000 && catalogCache.items.length) return catalogCache.items;
  const { items } = await catalog.listServices({ limit: '50' });
  catalogCache = { at: Date.now(), items };
  return items;
}

async function serviceById(id) {
  const found = (await liveServices()).find((item) => String(item.id) === String(id));
  if (found) return found;
  const doc = await catalog.findLiveService(id); // 404 SERVICE_NOT_FOUND when it is not live
  return catalog.shapeService(doc);
}

// ---------- free times ----------
const DEFAULT_HOURS = [['08:00', '22:00']];
const toMinutes = (hhmm) => {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
};
const pad = (n) => String(n).padStart(2, '0');

/** Free start times per Egypt day: inside the weekly hours, 2+ hours ahead, not overlapping an active booking. */
async function freeTimes(provider, durationMinutes, fromDate, days) {
  const weekly = eligibility.slotsOf(provider).filter((slot) => slot.day && toMinutes(slot.from) !== null && toMinutes(slot.to) !== null);
  const first = fromCairoLocal(fromDate, '00:00');
  const last = new Date(first.getTime() + (days + 1) * 24 * 60 * 60 * 1000);
  const { ACTIVE_BOOKING_STATUSES } = require('../../services/marketplace.service');
  const busy = await Booking.find({
    providerId: provider._id,
    status: { $in: ACTIVE_BOOKING_STATUSES },
    scheduledAt: { $gte: new Date(first.getTime() - 24 * 60 * 60 * 1000), $lt: last },
  })
    .select('scheduledAt durationMinutes')
    .lean();
  const overlaps = (start) => {
    const end = start + durationMinutes * 60000;
    return busy.some((b) => {
      const from = new Date(b.scheduledAt).getTime();
      return from < end && from + (b.durationMinutes || 60) * 60000 > start;
    });
  };
  const result = [];
  const earliest = Date.now() + MIN_LEAD_MS;
  for (let offset = 0; offset < days; offset += 1) {
    const [y, m, d] = fromDate.split('-').map(Number);
    const date = new Date(Date.UTC(y, m - 1, d + offset)).toISOString().slice(0, 10);
    const noon = fromCairoLocal(date, '12:00');
    if (!noon) continue;
    const weekday = cairoParts(noon).weekday;
    const ranges = weekly.length ? weekly.filter((slot) => slot.day === weekday).map((slot) => [slot.from, slot.to]) : DEFAULT_HOURS;
    const times = [];
    for (const [from, to] of ranges) {
      const start = Math.ceil(toMinutes(from) / 30) * 30;
      for (let minutes = start; minutes < toMinutes(to); minutes += 30) {
        const time = `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
        const at = fromCairoLocal(date, time);
        if (at && at.getTime() >= earliest && !overlaps(at.getTime())) times.push({ time, at });
      }
    }
    const unique = [...new Map(times.map((item) => [item.time, item])).values()].sort((a, b) => a.time.localeCompare(b.time));
    if (unique.length) result.push({ date, times: spread(unique, 8) });
  }
  return result;
}

// At most `max` times, spread across the day (not only the morning)
function spread(items, max) {
  if (items.length <= max) return items;
  const step = (items.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => items[Math.round(i * step)]);
}

// ---------- the booking request (direct request) ----------

/** The patient may book: complete profile and verified identity (same check as the request endpoints). */
async function ensureEligible(user, locale, turn) {
  try {
    await require('../../services/request.service').checkPatientEligibility(user._id);
  } catch (error) {
    if (error?.code === 'PROFILE_INCOMPLETE' || error?.code === 'PROFILE_NOT_FOUND') {
      const missing = (error.details?.missingFields || []).map((key) => t(locale, `missing.${key}`));
      turn.card({ type: 'links', items: [link(locale, 'profile', '/patient/profile')] });
      throw problem('PROFILE_INCOMPLETE', `Booking needs a complete profile. Missing: ${missing.join(', ') || 'basic details'}. A button to the profile page is shown.`);
    }
    if (error?.code === 'PATIENT_NOT_VERIFIED') {
      turn.card({ type: 'links', items: [link(locale, 'verification', '/patient/verification')] });
      throw problem('PATIENT_NOT_VERIFIED', `Booking needs a verified identity (status: ${error.details?.identityStatus || 'none'}). A button to the verification page is shown; if it is pending, they wait for the review.`);
    }
    throw error;
  }
}

/** The visit address: the profile's address, with the street/building the user gave in the chat taking priority. */
async function visitAddress(user, overrides) {
  const profile = await PatientProfile.findOne({ userId: user._id }).select('location').lean();
  const location = profile?.location || {};
  const governorate = toGovernorateKey(location.governorate);
  const city = (location.city || location.area || '').trim();
  const street = (overrides.street || location.street || location.address || '').trim();
  if (!governorate || !city) throw problem('ADDRESS_MISSING', 'The profile has no governorate/area. Ask them to add it on the profile page (call open_page with profile).');
  if (street.length < 2) {
    throw problem('STREET_NEEDED', 'The visit address needs a street. Ask the user for the street name and building number (and apartment if any), then call this tool again with street/building/apartment.');
  }
  return {
    governorate,
    city,
    street,
    buildingNumber: (overrides.building || location.building || '').trim() || undefined,
    apartmentNumber: (overrides.apartment || location.apartment || '').trim() || undefined,
    locationNotes: (location.landmark || '').trim() || undefined,
  };
}

function readDescription(description) {
  const text = String(description || '').replace(/\s+/g, ' ').trim();
  if (text.length < 10) throw problem('DESCRIPTION_TOO_SHORT', 'Ask the user to describe the case or what they need in a sentence (at least 10 characters).');
  return text.slice(0, 2000);
}

function readBudget(budget, service, locale) {
  const min = Number(service.minPrice) || 0;
  const amount = budget ?? min;
  if (!(Number(amount) > 0)) throw problem('BUDGET_NEEDED', 'This service has no listed price. Ask the user how much they want to pay (EGP), then call again with budget.');
  if (Number(amount) < min) throw problem('BUDGET_TOO_LOW', `The amount must be at least ${formatMoney(min, locale)} (the service minimum).`);
  return Number(amount);
}

const addressLine = (address, locale) =>
  [
    address.street,
    address.buildingNumber && `${t(locale, 'labels.building')} ${address.buildingNumber}`,
    address.apartmentNumber && `${t(locale, 'labels.apartment')} ${address.apartmentNumber}`,
    placeOf(address.governorate, address.city, locale),
  ].filter(Boolean).join(locale === 'en' ? ', ' : '، ');

// ---------- the tools ----------

function tools({ z, define, user, locale, turn }) {
  const id = z.string().describe('Id from your previous tool results.');
  const date = z.string().describe('YYYY-MM-DD (Egypt date).');
  const time = z.string().describe('HH:mm, 24h (Egypt time).');

  return [
    define('list_services', {
      description:
        'The live catalog of home services (names, what they are for, starting prices, durations). Use it to match the user\'s need or symptoms ' +
        'to services. It shows nothing to the user: then call show_services or find_providers.',
      input: z.object({}),
      run: async () => {
        const items = await liveServices();
        return {
          services: items.map((s) => ({
            serviceId: s.id,
            name: nameOf(s, locale),
            otherName: nameOf(s, locale === 'en' ? 'ar' : 'en'),
            about: truncate(locale === 'en' ? s.shortDescriptionEn || s.shortDescriptionAr : s.shortDescriptionAr || s.shortDescriptionEn, 160),
            providerTypes: (s.providerTypes || []).map((p) => nameOf(p, 'en')),
            fromPrice: s.minPrice,
            minutes: s.estimatedDurationMinutes,
          })),
        };
      },
    }),

    define('show_services', {
      description: 'Show service cards to the user (1 to 4 services that fit), each with a button to see its providers.',
      input: z.object({ serviceIds: z.array(z.string()).min(1).max(4) }),
      run: async ({ serviceIds }) => {
        const items = [];
        for (const serviceId of serviceIds) {
          const s = await serviceById(requireId(serviceId, 'service'));
          const name = nameOf(s, locale);
          items.push({
            id: String(s.id),
            title: name,
            subtitle: truncate(locale === 'en' ? s.shortDescriptionEn || s.shortDescriptionAr : s.shortDescriptionAr || s.shortDescriptionEn, 140),
            meta: [
              s.minPrice ? `${t(locale, 'labels.from')} ${formatMoney(s.minPrice, locale, s.currency)}` : null,
              s.estimatedDurationMinutes ? `${s.estimatedDurationMinutes} ${t(locale, 'labels.minutes')}` : null,
            ].filter(Boolean),
            imageUrl: s.imageUrl || null,
            href: `/services/${s.id}`,
            action: { label: t(locale, 'actions.viewProviders', { service: name }), prompt: t(locale, 'actions.viewProviders', { service: name }) },
          });
        }
        turn.card({ type: 'services', title: t(locale, 'cards.services'), items });
        return { shown: 'services card', services: items.map((item, i) => ({ n: i + 1, serviceId: item.id, name: item.title })) };
      },
    }),

    define('find_providers', {
      description:
        'Find approved providers of one service, ranked for this patient (their area first), and show them as cards. ' +
        'Use after picking a service. Up to 5 providers.',
      input: z.object({
        serviceId: id,
        sort: z.enum(['best_match', 'nearest', 'rating', 'experience']).optional(),
        governorate: z.string().max(40).optional().describe('Only if the user asked for another governorate than their own.'),
        availableOnly: z.boolean().optional().describe('Only providers currently accepting requests (default true).'),
      }),
      run: async ({ serviceId, sort, governorate, availableOnly }) => {
        const service = await serviceById(requireId(serviceId, 'service'));
        const page = await matching.rankServiceProviders(user, String(service.id), {
          limit: '5',
          ...(sort ? { sort } : {}),
          ...(governorate ? { governorate } : {}),
          ...(availableOnly === false ? {} : { available: 'true' }),
        });
        const serviceName = nameOf(service, locale);
        if (!page.items.length) {
          return {
            providers: [],
            note: 'No approved provider matches right now. Offer to post a public request for this service (propose_public_request) so providers send offers, or to search another governorate.',
          };
        }
        const items = page.items.map((p) => ({
          id: String(p.id),
          name: p.fullName,
          role: nameOf(p.title, locale),
          photoUrl: p.photoUrl || null,
          ...stars(p.ratingAvg, p.ratingCount),
          years: p.yearsOfExperience || 0,
          place: (p.areas || []).slice(0, 2).join(locale === 'en' ? ', ' : '، ') || placeOf(p.coverage?.[0], null, locale),
          available: p.isAvailable !== false,
          distanceKm: Number.isFinite(p.match?.distanceKm) ? Math.round(p.match.distanceKm) : null,
          href: `/providers/${p.id}`,
          actions: [{ label: t(locale, 'actions.times', { name: p.fullName }), prompt: t(locale, 'actions.times', { name: p.fullName }) }],
        }));
        turn.card({ type: 'providers', title: `${t(locale, 'cards.providers')} · ${serviceName}`, items });
        return {
          shown: 'providers card',
          serviceId: String(service.id),
          service: serviceName,
          providers: items.map((p, i) => ({ n: i + 1, providerId: p.id, name: p.name, rating: p.rating, reviews: p.ratingCount, years: p.years, available: p.available, distanceKm: p.distanceKm })),
        };
      },
    }),

    define('provider_details', {
      description: 'Details of one provider (bio, services with prices, working hours, areas). Shows their card.',
      input: z.object({ providerId: id }),
      run: async ({ providerId }) => {
        const { provider, approvedServices } = await catalog.getPublicProvider(requireId(providerId, 'provider'));
        turn.card({
          type: 'providers',
          title: provider.fullName,
          items: [{
            id: String(provider.id), name: provider.fullName, role: nameOf(provider.title, locale), photoUrl: provider.photoUrl || null,
            ...stars(provider.ratingAvg, provider.ratingCount), years: provider.yearsOfExperience || 0,
            place: (provider.coverage || []).slice(0, 3).map((g) => placeOf(g, null, locale)).join(locale === 'en' ? ', ' : '، '),
            available: provider.isAvailable !== false, href: `/providers/${provider.id}`,
            actions: [{ label: t(locale, 'actions.times', { name: provider.fullName }), prompt: t(locale, 'actions.times', { name: provider.fullName }) }],
          }],
        });
        return {
          providerId: String(provider.id),
          name: provider.fullName,
          bio: truncate(provider.bio, 300),
          years: provider.yearsOfExperience,
          rating: provider.ratingAvg,
          available: provider.isAvailable !== false,
          areas: provider.coverage,
          workingHours: provider.availability,
          services: approvedServices.map((s) => ({ serviceId: String(s.id), name: nameOf(s, locale), fromPrice: s.minPrice, minutes: s.estimatedDurationMinutes })),
        };
      },
    }),

    define('available_times', {
      description:
        'Free visit times of one provider for one service over the next days (inside their working hours, 2+ hours ahead, not already booked). ' +
        'Shows tappable time chips. Use before propose_booking.',
      input: z.object({
        providerId: id,
        serviceId: id,
        fromDate: date.optional().describe('First day to look at (default today, Egypt).'),
        days: z.number().int().min(1).max(7).optional().describe('How many days to look at (default 5).'),
      }),
      run: async ({ providerId, serviceId, fromDate, days }) => {
        const provider = await ProviderProfile.findOne({ _id: requireId(providerId, 'provider'), isApproved: true }).select('fullName availability isAvailable serviceArea').lean();
        if (!provider) throw problem('PROVIDER_NOT_FOUND', 'This provider is not available on the platform now.');
        if (provider.isAvailable === false) throw problem('PROVIDER_UNAVAILABLE', 'This provider is not accepting new requests right now. Offer other providers.');
        const service = await serviceById(requireId(serviceId, 'service'));
        if (!(await eligibility.isApprovedFor(provider._id, service.id))) {
          throw problem('NOT_OFFERED', 'This provider does not offer this service. Use provider_details to see what they offer, or find_providers.');
        }
        const start = /^\d{4}-\d{2}-\d{2}$/.test(fromDate || '') && fromDate >= cairoDate(0) ? fromDate : cairoDate(0);
        const found = await freeTimes(provider, service.estimatedDurationMinutes || 60, start, days || 5);
        if (!found.length) return { days: [], note: 'No free time in these days. Offer later days (fromDate) or another provider.' };
        const serviceName = nameOf(service, locale);
        const shown = found.slice(0, 4);
        turn.card({
          type: 'slots',
          title: t(locale, 'cards.slots'),
          subtitle: `${provider.fullName} · ${serviceName}`,
          days: shown.map((day) => ({
            label: formatDay(day.times[0].at, locale),
            times: day.times.map((slot) => ({
              label: formatTime(slot.at, locale),
              prompt: t(locale, 'actions.book', { service: serviceName, name: provider.fullName, day: formatDay(slot.at, locale), time: formatTime(slot.at, locale) }),
            })),
          })),
          link: { label: t(locale, 'links.editRequest'), href: `/providers/${provider._id}?request=${service.id}` },
        });
        return {
          shown: 'time chips',
          providerId: String(provider._id),
          serviceId: String(service.id),
          days: shown.map((day) => ({ date: day.date, times: day.times.map((slot) => slot.time) })),
        };
      },
    }),

    define('propose_booking', {
      description:
        'Prepare a booking request to one provider for one service at a date and time. Shows a confirmation card; NOTHING is sent until the user ' +
        'presses Confirm. The visit address is the one on the profile (pass street/building/apartment only if the user gave them in the chat).',
      input: z.object({
        providerId: id,
        serviceId: id,
        date,
        time,
        description: z.string().max(2000).describe('The case in the user\'s own words: symptoms or what they need (at least 10 characters).'),
        budget: z.number().positive().optional().describe('Only if the user named an amount in EGP; the default is the service starting price.'),
        notes: z.string().max(500).optional().describe('Extra notes for the provider, if the user gave any.'),
        street: z.string().max(120).optional(),
        building: z.string().max(40).optional(),
        apartment: z.string().max(40).optional(),
      }),
      run: async (args) => {
        const description = readDescription(args.description);
        const at = readVisitTime(args.date, args.time);
        await ensureEligible(user, locale, turn);
        const service = await serviceById(requireId(args.serviceId, 'service'));
        const provider = await ProviderProfile.findOne({ _id: requireId(args.providerId, 'provider'), isApproved: true }).select('fullName availability isAvailable serviceArea').lean();
        if (!provider) throw problem('PROVIDER_NOT_FOUND', 'This provider is not available on the platform now.');
        if (!(await eligibility.isApprovedFor(provider._id, service.id))) throw problem('NOT_OFFERED', 'This provider does not offer this service.');
        const address = await visitAddress(user, args);
        if (!eligibility.coversGovernorate(provider, address.governorate)) throw problem('AREA_NOT_COVERED', 'This provider does not serve the patient\'s governorate. Offer other providers (find_providers).');
        if (!eligibility.isAvailableAt(provider, at)) throw problem('OUTSIDE_PROVIDER_HOURS', 'That time is outside the provider\'s working hours or they are not accepting requests. Use available_times.');
        const { providerBusy } = require('../../services/marketplace.service');
        if (await providerBusy(provider._id, at, service.estimatedDurationMinutes || 60)) throw problem('SLOT_TAKEN', 'The provider is already booked at that time. Use available_times to pick another.');
        const budget = readBudget(args.budget, service, locale);
        const notes = args.notes ? String(args.notes).trim().slice(0, 500) : undefined;
        const serviceName = nameOf(service, locale);

        const card = await createAction({
          user, role: 'patient', conversationId: turn.conversationId, type: 'patient.direct_request',
          payload: {
            providerName: provider.fullName,
            request: {
              providerId: String(provider._id), catalogId: String(service.id), preferredDate: args.date, preferredTime: args.time,
              description, budget, address, ...(notes ? { notes } : {}),
            },
          },
          card: {
            title: t(locale, 'confirm.directRequest'),
            lines: [
              { label: t(locale, 'labels.service'), value: serviceName },
              { label: t(locale, 'labels.provider'), value: provider.fullName },
              { label: t(locale, 'labels.time'), value: formatWhen(at, locale) },
              { label: t(locale, 'labels.address'), value: addressLine(address, locale) },
              { label: t(locale, 'labels.budget'), value: formatMoney(budget, locale, service.currency) },
              { label: t(locale, 'labels.notes'), value: truncate(description, 160) },
            ],
            note: t(locale, 'confirm.noteDirect'),
            editLink: { label: t(locale, 'links.editRequest'), href: `/providers/${provider._id}?request=${service.id}` },
          },
        });
        turn.card(card);
        return { shown: 'confirmation card', waitingFor: 'the user to press Confirm', provider: provider.fullName, service: serviceName, when: formatWhen(at, locale), budget };
      },
    }),

    define('propose_public_request', {
      description:
        'Prepare a public request for a service (approved providers in the area send offers; the user later picks one). Shows a confirmation card; ' +
        'nothing is posted until the user presses Confirm. Use when no provider fits or the user wants offers.',
      input: z.object({
        serviceId: id,
        date,
        time,
        description: z.string().max(2000).describe('The case in the user\'s own words (at least 10 characters).'),
        budget: z.number().positive().optional().describe('Only if the user named an amount in EGP.'),
        street: z.string().max(120).optional(),
        building: z.string().max(40).optional(),
        apartment: z.string().max(40).optional(),
      }),
      run: async (args) => {
        const description = readDescription(args.description);
        const at = readVisitTime(args.date, args.time);
        await ensureEligible(user, locale, turn);
        const service = await serviceById(requireId(args.serviceId, 'service'));
        const address = await visitAddress(user, args);
        const coverage = (service.coverageGovernorates || []).map(toGovernorateKey).filter(Boolean);
        if (coverage.length && !coverage.includes(address.governorate)) throw problem('GOVERNORATE_NOT_COVERED', 'This service is not offered in the patient\'s governorate yet.');
        const min = Number(service.minPrice) || 0;
        if (args.budget !== undefined && args.budget < min) throw problem('BUDGET_TOO_LOW', `The amount must be at least ${formatMoney(min, locale)}.`);
        const serviceName = nameOf(service, locale);
        const card = await createAction({
          user, role: 'patient', conversationId: turn.conversationId, type: 'patient.public_request',
          payload: {
            request: {
              catalogId: String(service.id), preferredDate: args.date, preferredTime: args.time, description, address,
              ...(args.budget !== undefined ? { budget: args.budget } : {}),
            },
          },
          card: {
            title: t(locale, 'confirm.publicRequest'),
            lines: [
              { label: t(locale, 'labels.service'), value: serviceName },
              { label: t(locale, 'labels.time'), value: formatWhen(at, locale) },
              { label: t(locale, 'labels.address'), value: addressLine(address, locale) },
              ...(args.budget !== undefined ? [{ label: t(locale, 'labels.budget'), value: formatMoney(args.budget, locale, service.currency) }] : []),
              { label: t(locale, 'labels.notes'), value: truncate(description, 160) },
            ],
            note: t(locale, 'confirm.notePublic'),
            editLink: { label: t(locale, 'links.editRequest'), href: `/services/${service.id}?request=open` },
          },
        });
        turn.card(card);
        return { shown: 'confirmation card', waitingFor: 'the user to press Confirm', service: serviceName, when: formatWhen(at, locale) };
      },
    }),

    define('my_bookings', {
      description: 'The patient\'s bookings: upcoming (soonest first) or past (latest first). Shows them as a list.',
      input: z.object({ scope: z.enum(['upcoming', 'past']) }),
      run: async ({ scope }) => {
        const { bookings } = await require('../../services/booking.service').getPatientBookings(user._id, { scope: scope === 'upcoming' ? 'active' : 'history', limit: '20' });
        const list = scope === 'upcoming' ? [...bookings].sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)) : bookings;
        const shown = list.slice(0, 5);
        if (!shown.length) return { bookings: [], note: scope === 'upcoming' ? 'No upcoming bookings.' : 'No past bookings.' };
        turn.card({
          type: 'list',
          title: t(locale, 'cards.bookings'),
          items: shown.map((b) => ({
            id: String(b._id),
            title: nameOf(b.catalogId, locale) || b.serviceId?.title || '',
            subtitle: b.providerId?.fullName || '',
            meta: [formatWhen(b.scheduledAt, locale), formatMoney(b.priceSnapshot, locale, b.currencySnapshot)].filter(Boolean),
            badge: badge(locale, 'booking', b.status, BOOKING_TONE),
            href: `/patient/bookings/${b._id}`,
          })),
          link: link(locale, 'bookings', '/patient/bookings'),
        });
        return {
          shown: 'bookings list',
          bookings: shown.map((b, i) => ({
            n: i + 1, bookingId: String(b._id), service: nameOf(b.catalogId, locale), provider: b.providerId?.fullName || null,
            when: formatWhen(b.scheduledAt, locale), status: b.status,
          })),
        };
      },
    }),

    define('propose_cancel_booking', {
      description: 'Prepare cancelling one of the patient\'s bookings (needs a reason). Shows a confirmation card; nothing is cancelled until Confirm.',
      input: z.object({ bookingId: id, reason: z.string().max(500).describe('Why they cancel, in their words.') }),
      run: async ({ bookingId, reason }) => {
        const text = String(reason || '').trim();
        if (text.length < 3) throw problem('REASON_REQUIRED', 'Ask the user briefly why they cancel.');
        const b = await require('../../services/booking.service').getBookingDetails(user._id, requireId(bookingId, 'booking'));
        if (String(b.patientUserId) !== String(user._id)) throw problem('NOT_FOUND', 'Booking not found.');
        const cancellable = ['pending_payment', 'pending_provider', 'confirmed', 'upcoming', 'provider_on_the_way', 'arrived'];
        if (!cancellable.includes(b.status)) throw problem('NOT_CANCELLABLE', `A booking that is "${b.status}" cannot be cancelled.`);
        const card = await createAction({
          user, role: 'patient', conversationId: turn.conversationId, type: 'patient.cancel_booking',
          payload: { bookingId: String(b._id), reason: text },
          card: {
            title: t(locale, 'confirm.cancelBooking'),
            lines: [
              { label: t(locale, 'labels.service'), value: nameOf(b.catalogId, locale) },
              { label: t(locale, 'labels.provider'), value: b.providerId?.fullName || '' },
              { label: t(locale, 'labels.time'), value: formatWhen(b.scheduledAt, locale) },
              { label: t(locale, 'labels.reason'), value: truncate(text, 160) },
            ],
            note: t(locale, 'confirm.noteCancel'),
            editLink: { label: t(locale, 'links.booking'), href: `/patient/bookings/${b._id}` },
          },
        });
        turn.card(card);
        return { shown: 'confirmation card', waitingFor: 'the user to press Confirm' };
      },
    }),

    define('my_requests', {
      description: 'The patient\'s requests (public requests with offers, and direct requests to a provider) with their status.',
      input: z.object({ status: z.enum(['open', 'closed', 'all']).optional() }),
      run: async ({ status }) => {
        const result = await require('../../services/request.service').listPatientRequests(user._id, { limit: '5', ...(status && status !== 'all' ? { status } : {}) });
        const requests = result.requests || [];
        if (!requests.length) return { requests: [], note: 'No requests.' };
        turn.card({
          type: 'list',
          title: t(locale, 'cards.requests'),
          items: requests.map((r) => {
            const service = nameOf(r.service, locale);
            return {
              id: String(r.id),
              title: service,
              subtitle: r.type === 'direct' ? r.targetProvider?.fullName || '' : r.selectedProvider?.fullName || `${r.availableOffersCount || 0} ${t(locale, 'labels.offers')}`,
              meta: [formatWhen(r.preferredAt, locale), placeOf(r.governorate, r.city, locale)].filter(Boolean),
              badge: badge(locale, 'request', r.status, REQUEST_TONE),
              href: `/patient/requests/${r.id}`,
              ...(r.acceptingOffers && r.availableOffersCount > 0 ? { actions: [{ label: t(locale, 'actions.offers', { service }), prompt: t(locale, 'actions.offers', { service }) }] } : {}),
            };
          }),
          link: link(locale, 'requests', '/patient/requests'),
        });
        return {
          shown: 'requests list',
          requests: requests.map((r, i) => ({
            n: i + 1, requestId: String(r.id), type: r.type, service: nameOf(r.service, locale), status: r.status, when: formatWhen(r.preferredAt, locale),
            offersToChooseFrom: r.availableOffersCount || 0, provider: r.targetProvider?.fullName || r.selectedProvider?.fullName || null, bookingId: r.bookingId ? String(r.bookingId) : null,
          })),
        };
      },
    }),

    define('request_offers', {
      description: 'The offers providers sent on one of the patient\'s public requests (price, time, provider), with which ones can be chosen.',
      input: z.object({ requestId: id }),
      run: async ({ requestId }) => {
        const { offers, request } = await require('../../services/marketplace.service').getRequestOffers(requireId(requestId, 'request'), user._id);
        if (!offers.length) return { offers: [], note: 'No offers yet. Providers are notified; offers usually come within hours.' };
        const listed = await require('../../services/request.service').getRequestDetail(String(request.id), user._id).catch(() => null);
        const service = nameOf(listed?.service || listed?.request?.service, locale);
        turn.card({
          type: 'list',
          title: t(locale, 'cards.offers'),
          items: offers.slice(0, 6).map((o) => ({
            id: String(o.id),
            title: o.provider?.fullName || '',
            subtitle: [nameOf(o.provider?.title, locale), o.provider?.ratingAvg ? `★ ${Math.round(o.provider.ratingAvg * 10) / 10}` : null].filter(Boolean).join(' · '),
            meta: [formatMoney(o.price, locale, request.currency), formatWhen(o.availableAt, locale), o.durationMinutes ? `${o.durationMinutes} ${t(locale, 'labels.minutes')}` : null].filter(Boolean),
            badge: badge(locale, 'offer', o.status, { sent: 'brand', accepted: 'success' }),
            href: o.provider?.publicProfile ? `/providers/${o.provider.id}` : null,
            ...(o.selectable ? { actions: [{ label: t(locale, 'actions.chooseOffer', { name: o.provider?.fullName || '', service }), prompt: t(locale, 'actions.chooseOffer', { name: o.provider?.fullName || '', service }) }] } : {}),
          })),
          link: link(locale, 'request', `/patient/requests/${request.id}`),
        });
        return {
          shown: 'offers list',
          requestId: String(request.id),
          offers: offers.slice(0, 6).map((o, i) => ({ n: i + 1, offerId: String(o.id), provider: o.provider?.fullName || null, price: o.price, when: formatWhen(o.availableAt, locale), selectable: o.selectable })),
        };
      },
    }),

    define('propose_select_offer', {
      description: 'Prepare choosing one offer on a public request (this books it). Shows a confirmation card; nothing happens until Confirm.',
      input: z.object({ requestId: id, offerId: id }),
      run: async ({ requestId, offerId }) => {
        await ensureEligible(user, locale, turn);
        const { offer } = await require('../../services/marketplace.service').getRequestOffers(requireId(requestId, 'request'), user._id, requireId(offerId, 'offer'));
        if (!offer.selectable) throw problem('OFFER_NOT_SELECTABLE', 'This offer can no longer be chosen (expired, withdrawn or the request is closed). Show the current offers.');
        const card = await createAction({
          user, role: 'patient', conversationId: turn.conversationId, type: 'patient.select_offer',
          payload: { requestId: String(requestId), offerId: String(offer.id) },
          card: {
            title: t(locale, 'confirm.selectOffer'),
            lines: [
              { label: t(locale, 'labels.provider'), value: offer.provider?.fullName || '' },
              { label: t(locale, 'labels.time'), value: formatWhen(offer.availableAt, locale) },
              { label: t(locale, 'labels.price'), value: formatMoney(offer.price, locale) },
              ...(offer.message ? [{ label: t(locale, 'labels.message'), value: truncate(offer.message, 140) }] : []),
            ],
            note: t(locale, 'confirm.noteSelect'),
            editLink: { label: t(locale, 'links.request'), href: `/patient/requests/${requestId}` },
          },
        });
        turn.card(card);
        return { shown: 'confirmation card', waitingFor: 'the user to press Confirm' };
      },
    }),

    define('propose_cancel_request', {
      description: 'Prepare cancelling one of the patient\'s open requests (needs a reason of 5+ characters). Confirmation card; nothing changes until Confirm.',
      input: z.object({ requestId: id, reason: z.string().max(500) }),
      run: async ({ requestId, reason }) => {
        const text = String(reason || '').trim();
        if (text.length < 5) throw problem('REASON_REQUIRED', 'Ask the user briefly why they cancel (a few words).');
        const detail = await require('../../services/request.service').getRequestDetail(requireId(requestId, 'request'), user._id);
        const request = detail.request || detail;
        if (request.status !== 'open') throw problem('NOT_CANCELLABLE', `This request is "${request.status}" and cannot be cancelled.`);
        const card = await createAction({
          user, role: 'patient', conversationId: turn.conversationId, type: 'patient.cancel_request',
          payload: { requestId: String(requestId), reason: text },
          card: {
            title: t(locale, 'confirm.cancelRequest'),
            lines: [
              { label: t(locale, 'labels.service'), value: nameOf(detail.service || request.service, locale) },
              { label: t(locale, 'labels.reason'), value: truncate(text, 160) },
            ],
            note: t(locale, 'confirm.noteCancel'),
            editLink: { label: t(locale, 'links.request'), href: `/patient/requests/${requestId}` },
          },
        });
        turn.card(card);
        return { shown: 'confirmation card', waitingFor: 'the user to press Confirm' };
      },
    }),

    define('account_status', {
      description: 'What the patient account still needs before booking: profile completeness, missing fields, identity verification status.',
      input: z.object({}),
      run: async () => {
        const data = await require('../../services/patientProfile.service').readProfile(user);
        const policy = require('../../services/patientVerificationPolicy');
        const evaluation = policy.evaluatePatientEligibility(data.profile);
        let identity = evaluation.identityStatus;
        if (identity === 'pending') {
          const PatientVerification = require('../../models/PatientVerification');
          const filter = { patientId: data.profile.id };
          const [pending, latest] = await Promise.all([
            PatientVerification.exists({ ...filter, status: 'pending' }),
            PatientVerification.findOne(filter).sort({ createdAt: -1, _id: -1 }).select('status').lean(),
          ]);
          identity = policy.effectiveVerificationStatus(identity, pending, latest);
        }
        const ready = evaluation.missingFields.length === 0 && identity === 'verified';
        const missing = evaluation.missingFields.map((key) => t(locale, `missing.${key}`));
        const optional = (data.completion?.missing || []).filter((key) => !evaluation.missingFields.includes(key)).map((key) => t(locale, `missing.${key}`));
        turn.card({
          type: 'progress',
          title: t(locale, 'cards.profile'),
          percent: data.completion?.percent ?? null,
          steps: [
            { label: t(locale, 'progress.basics'), statusLabel: missing.length ? t(locale, 'progress.missing') : t(locale, 'progress.done'), tone: missing.length ? 'warning' : 'success' },
            { label: t(locale, 'progress.identity'), statusLabel: t(locale, `identity.${identity}`), tone: identity === 'verified' ? 'success' : identity === 'pending' ? 'info' : 'warning' },
            { label: t(locale, 'progress.ready'), statusLabel: ready ? t(locale, 'progress.done') : t(locale, 'progress.notYet'), tone: ready ? 'success' : 'neutral' },
          ],
          notes: [
            ...(missing.length ? [`${t(locale, 'progress.requiredMissing')}: ${missing.join(locale === 'en' ? ', ' : '، ')}`] : []),
            ...(optional.length ? [`${t(locale, 'progress.optionalMissing')}: ${optional.slice(0, 4).join(locale === 'en' ? ', ' : '، ')}`] : []),
          ],
          links: [
            ...(missing.length || optional.length ? [link(locale, 'profile', '/patient/profile')] : []),
            ...(identity !== 'verified' && identity !== 'pending' ? [link(locale, 'verification', '/patient/verification')] : []),
          ],
        });
        return { canBook: ready, missingRequired: evaluation.missingFields, identityStatus: identity, completionPercent: data.completion?.percent ?? null };
      },
    }),

    define('my_documents', {
      description: 'The patient\'s identity documents (ID card photos, selfie): status, the admin\'s decision and the automatic photo check.',
      input: z.object({}),
      run: async () => {
        const docs = await require('../../services/document.service').getRequiredDocumentsStatus(user);
        const { UserDocument } = require('../../models/UserDocument');
        const ids = docs.map((d) => d.documentId).filter(Boolean);
        const checks = ids.length ? await UserDocument.find({ _id: { $in: ids }, userId: user._id }).select('identityPreflight').lean() : [];
        const checkOf = new Map(checks.map((c) => [String(c._id), c.identityPreflight || null]));
        const items = docs.map((d) => {
          const check = d.documentId ? checkOf.get(String(d.documentId)) : null;
          const notes = [];
          if (d.status === 'rejected' && d.rejectionReason) notes.push(`${t(locale, 'labels.reason')}: ${d.rejectionReason}`);
          if (check?.quality === 'pass') notes.push(t(locale, 'ai.pass'));
          else if (check?.quality === 'review') notes.push(t(locale, 'ai.review'));
          return {
            title: locale === 'en' ? d.label : d.labelAr || d.label,
            statusLabel: t(locale, `document.${d.status}`) || d.status,
            tone: DOCUMENT_TONE[d.status] || 'neutral',
            notes,
          };
        });
        turn.card({ type: 'documents', title: t(locale, 'cards.documents'), items, link: link(locale, 'verification', '/patient/verification') });
        return {
          shown: 'documents card',
          documents: docs.map((d) => ({ name: d.label, status: d.status, rejectionReason: d.rejectionReason || null, automaticCheck: d.documentId ? checkOf.get(String(d.documentId))?.quality || null : null })),
          note: 'Identity photos are taken with the camera on the verification page (button shown). The admin decides; the automatic check only helps.',
        };
      },
    }),
  ];
}

module.exports = { tools, freeTimes, spread };
