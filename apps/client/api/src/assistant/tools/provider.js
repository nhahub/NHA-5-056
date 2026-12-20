'use strict';
// Provider tools: visits, direct requests (accept/decline), public requests (send offers), own offers, activation steps,
// documents (with the automatic check) and services to apply for.
const eligibility = require('../../services/providerEligibility.service');
const { t, link, badge, formatWhen, formatMoney, nameOf, placeOf, BOOKING_TONE, DOCUMENT_TONE } = require('../cards');
const { createAction } = require('../actions');
const { problem, requireId, truncate, firstName, cairoDate, readVisitTime } = require('./shared');

const ACTIVE = ['pending_provider', 'pending_payment', 'confirmed', 'upcoming', 'provider_on_the_way', 'arrived', 'in_progress'];

const sep = (locale) => (locale === 'en' ? ', ' : '، ');

function tools({ z, define, user, locale, turn }) {
  const id = z.string().describe('Id from your previous tool results.');

  return [
    define('my_visits', {
      description: 'The provider\'s visits (bookings): upcoming (next 14 days, soonest first), today, or past (last 30 days).',
      input: z.object({ scope: z.enum(['upcoming', 'today', 'past']) }),
      run: async ({ scope }) => {
        const range = scope === 'today' ? [cairoDate(0), cairoDate(1)] : scope === 'past' ? [cairoDate(-29), cairoDate(1)] : [cairoDate(0), cairoDate(14)];
        const { bookings } = await require('../../services/booking.service').getProviderBookings(user._id, { dateFrom: range[0], dateTo: range[1], limit: '50' });
        const now = Date.now();
        let list = bookings;
        if (scope === 'upcoming') list = bookings.filter((b) => ACTIVE.includes(b.status) && new Date(b.scheduledAt).getTime() > now - 3 * 60 * 60 * 1000);
        if (scope === 'past') list = bookings.filter((b) => !ACTIVE.includes(b.status) || new Date(b.scheduledAt).getTime() < now);
        list = [...list].sort((a, b) => (scope === 'past' ? new Date(b.scheduledAt) - new Date(a.scheduledAt) : new Date(a.scheduledAt) - new Date(b.scheduledAt)));
        const shown = list.slice(0, 5);
        if (!shown.length) return { visits: [], note: scope === 'past' ? 'No visits in the last 30 days.' : 'No visits in this period.' };
        turn.card({
          type: 'list',
          title: t(locale, 'cards.visits'),
          items: shown.map((b) => ({
            id: String(b._id),
            title: nameOf(b.catalogId, locale) || b.serviceId?.title || '',
            subtitle: firstName(b.patientId?.fullName),
            meta: [formatWhen(b.scheduledAt, locale), placeOf(b.address?.governorate, b.address?.city, locale), formatMoney(b.priceSnapshot, locale, b.currencySnapshot)].filter(Boolean),
            badge: badge(locale, 'booking', b.status, BOOKING_TONE),
            href: `/provider/visits/${b._id}`,
          })),
          link: link(locale, 'visits', '/provider/visits'),
        });
        return {
          shown: 'visits list',
          visits: shown.map((b, i) => ({
            n: i + 1, bookingId: String(b._id), service: nameOf(b.catalogId, locale), patient: firstName(b.patientId?.fullName),
            when: formatWhen(b.scheduledAt, locale), area: placeOf(b.address?.governorate, b.address?.city, locale), status: b.status,
          })),
        };
      },
    }),

    define('direct_requests', {
      description: 'Requests patients sent directly to this provider that are still open (to accept, decline, or answered with a counter-proposal).',
      input: z.object({}),
      run: async () => {
        const { requests } = await require('../../services/directRequest.service').listDirectRequests(user, { scope: 'open', limit: '5' });
        if (!requests.length) return { requests: [], note: 'No open direct requests.' };
        turn.card({
          type: 'list',
          title: t(locale, 'cards.direct'),
          items: requests.map((r) => {
            const name = r.patient?.firstName || '';
            return {
              id: String(r.id),
              title: nameOf(r.service, locale),
              subtitle: name,
              meta: [formatWhen(r.preferredTime?.from, locale), placeOf(r.governorate, r.city, locale), formatMoney(r.budget ?? r.minPriceSnapshot, locale, r.currency)].filter(Boolean),
              badge: r.awaitingResponse ? { label: t(locale, 'request.open'), tone: 'warning' } : { label: t(locale, 'offer.sent'), tone: 'info' },
              href: '/provider/requests',
              ...(r.awaitingResponse
                ? { actions: [
                  { label: t(locale, 'actions.accept', { name }), prompt: t(locale, 'actions.accept', { name }) },
                  { label: t(locale, 'actions.decline', { name }), prompt: t(locale, 'actions.decline', { name }) },
                ] }
                : {}),
            };
          }),
          link: link(locale, 'marketplace', '/provider/requests'),
        });
        return {
          shown: 'direct requests list',
          requests: requests.map((r, i) => ({
            n: i + 1, requestId: String(r.id), service: nameOf(r.service, locale), patient: r.patient?.firstName || null, when: formatWhen(r.preferredTime?.from, locale),
            area: placeOf(r.governorate, r.city, locale), price: r.budget ?? r.minPriceSnapshot, awaitingYourAnswer: r.awaitingResponse, description: truncate(r.description, 200),
          })),
        };
      },
    }),

    define('propose_accept_direct_request', {
      description: 'Prepare accepting a direct request at the patient\'s time and price (this creates the booking). Confirmation card; nothing happens until Confirm.',
      input: z.object({ requestId: id, message: z.string().max(500).optional().describe('Optional note to the patient.') }),
      run: async ({ requestId, message }) => {
        const r = await require('../../services/directRequest.service').getDirectRequest(user, requireId(requestId, 'request'));
        if (!r.awaitingResponse) throw problem('REQUEST_NOT_OPEN', 'This request is no longer waiting for your answer.');
        const price = r.budget ?? r.minPriceSnapshot;
        const card = await createAction({
          user, role: 'provider', conversationId: turn.conversationId, type: 'provider.accept_direct',
          payload: { requestId: String(r.id), ...(message ? { message: String(message).trim() } : {}) },
          card: {
            title: t(locale, 'confirm.acceptDirect'),
            lines: [
              { label: t(locale, 'labels.service'), value: nameOf(r.service, locale) },
              { label: t(locale, 'labels.patient'), value: r.patient?.firstName || '' },
              { label: t(locale, 'labels.time'), value: formatWhen(r.preferredTime?.from, locale) },
              { label: t(locale, 'labels.area'), value: placeOf(r.governorate, r.city, locale) },
              { label: t(locale, 'labels.price'), value: formatMoney(price, locale, r.currency) },
              ...(message ? [{ label: t(locale, 'labels.message'), value: truncate(message, 140) }] : []),
            ],
            editLink: { label: t(locale, 'links.marketplace'), href: '/provider/requests' },
          },
        });
        turn.card(card);
        return { shown: 'confirmation card', waitingFor: 'the provider to press Confirm' };
      },
    }),

    define('propose_decline_direct_request', {
      description: 'Prepare declining a direct request (a reason of 5 to 500 characters is required). Confirmation card; nothing happens until Confirm.',
      input: z.object({ requestId: id, reason: z.string().max(500) }),
      run: async ({ requestId, reason }) => {
        const text = String(reason || '').trim();
        if (text.length < 5) throw problem('REASON_REQUIRED', 'Ask the provider for a short reason to tell the patient.');
        const r = await require('../../services/directRequest.service').getDirectRequest(user, requireId(requestId, 'request'));
        if (r.status !== 'open') throw problem('REQUEST_NOT_OPEN', 'This request is no longer open.');
        const card = await createAction({
          user, role: 'provider', conversationId: turn.conversationId, type: 'provider.decline_direct',
          payload: { requestId: String(r.id), reason: text },
          card: {
            title: t(locale, 'confirm.declineDirect'),
            lines: [
              { label: t(locale, 'labels.service'), value: nameOf(r.service, locale) },
              { label: t(locale, 'labels.patient'), value: r.patient?.firstName || '' },
              { label: t(locale, 'labels.reason'), value: truncate(text, 160) },
            ],
            note: t(locale, 'confirm.noteCancel'),
          },
        });
        turn.card(card);
        return { shown: 'confirmation card', waitingFor: 'the provider to press Confirm' };
      },
    }),

    define('open_requests', {
      description: 'Public patient requests in the provider\'s areas and approved services that they have not answered yet (soonest visit first).',
      input: z.object({ serviceId: id.optional() }),
      run: async ({ serviceId }) => {
        const { requests } = await require('../../services/marketplace.service').getAvailableRequests(user._id, {
          applicationState: 'new', sort: 'appointment', limit: '5', ...(serviceId ? { catalogId: requireId(serviceId, 'service') } : {}),
        });
        if (!requests.length) return { requests: [], note: 'No new public requests match their services and areas right now (or their account is not active / not accepting requests).' };
        turn.card({
          type: 'list',
          title: t(locale, 'cards.marketplace'),
          items: requests.map((r) => {
            const service = nameOf(r.service, locale);
            const area = placeOf(r.governorate, r.city, locale);
            return {
              id: String(r.id),
              title: service,
              subtitle: truncate(r.description, 90),
              meta: [formatWhen(r.preferredTime?.from, locale), area, r.budget ? formatMoney(r.budget, locale, r.currency) : `${t(locale, 'labels.from')} ${formatMoney(r.minPriceSnapshot, locale, r.currency)}`, `${r.offersCount || 0} ${t(locale, 'labels.offers')}`].filter(Boolean),
              href: '/provider/requests',
              actions: [{ label: t(locale, 'actions.offer', { service, area }), prompt: t(locale, 'actions.offer', { service, area }) }],
            };
          }),
          link: link(locale, 'marketplace', '/provider/requests'),
        });
        return {
          shown: 'requests list',
          requests: requests.map((r, i) => ({
            n: i + 1, requestId: String(r.id), service: nameOf(r.service, locale), when: formatWhen(r.preferredTime?.from, locale), preferredFrom: r.preferredTime?.from,
            preferredTo: r.preferredTime?.to || null, area: placeOf(r.governorate, r.city, locale), budget: r.budget, minPrice: r.minPriceSnapshot,
            minutes: r.service?.estimatedDuration || null, offers: r.offersCount || 0, description: truncate(r.description, 200),
          })),
        };
      },
    }),

    define('propose_offer', {
      description:
        'Prepare an offer on a public request: price (EGP, at least the request minimum), the visit date and time, optional duration and message. ' +
        'Confirmation card; nothing is sent until Confirm.',
      input: z.object({
        requestId: id,
        price: z.number().positive(),
        date: z.string().describe('YYYY-MM-DD (Egypt).'),
        time: z.string().describe('HH:mm 24h (Egypt).'),
        durationMinutes: z.number().int().min(15).max(480).optional(),
        message: z.string().max(500).optional(),
      }),
      run: async (args) => {
        const market = require('../../services/marketplace.service');
        const detail = await market.getRequestDetailForProvider(requireId(args.requestId, 'request'), user._id);
        const r = detail.request;
        if (r.type !== 'public' || r.status !== 'open') throw problem('REQUEST_NOT_OPEN', 'This request is no longer open.');
        if (detail.alreadyApplied) throw problem('APPLICATION_ALREADY_EXISTS', 'They already sent an offer on this request.');
        const min = Number(r.minPriceSnapshot) || 0;
        if (args.price < min) throw problem('PRICE_TOO_LOW', `The price must be at least ${formatMoney(min, locale, r.currency)}.`);
        const at = readVisitTime(args.date, args.time);
        if (r.preferredTime?.to && (at < new Date(r.preferredTime.from) || at > new Date(r.preferredTime.to))) {
          throw problem('TIME_OUTSIDE_RANGE', `The patient asked for a time between ${formatWhen(r.preferredTime.from, locale)} and ${formatWhen(r.preferredTime.to, locale)}.`);
        }
        const provider = await eligibility.providerOfUser(user._id);
        if (!eligibility.isAvailableAt(provider, at)) throw problem('OUTSIDE_YOUR_HOURS', 'That time is outside their working hours (or they turned off new requests).');
        const durationMinutes = args.durationMinutes || detail.service?.estimatedDuration || 60;
        if (await market.providerBusy(provider._id, at, durationMinutes)) throw problem('SLOT_TAKEN', 'They already have a visit at that time.');
        const card = await createAction({
          user, role: 'provider', conversationId: turn.conversationId, type: 'provider.send_offer',
          payload: { requestId: String(r.id), price: args.price, durationMinutes, availableDate: args.date, availableTime: args.time, ...(args.message ? { message: String(args.message).trim() } : {}) },
          card: {
            title: t(locale, 'confirm.sendOffer'),
            lines: [
              { label: t(locale, 'labels.service'), value: nameOf(detail.service, locale) },
              { label: t(locale, 'labels.area'), value: placeOf(r.governorate, r.city, locale) },
              { label: t(locale, 'labels.time'), value: formatWhen(at, locale) },
              { label: t(locale, 'labels.duration'), value: `${durationMinutes} ${t(locale, 'labels.minutes')}` },
              { label: t(locale, 'labels.price'), value: formatMoney(args.price, locale, r.currency) },
              ...(args.message ? [{ label: t(locale, 'labels.message'), value: truncate(args.message, 140) }] : []),
            ],
            editLink: { label: t(locale, 'links.marketplace'), href: '/provider/requests' },
          },
        });
        turn.card(card);
        return { shown: 'confirmation card', waitingFor: 'the provider to press Confirm' };
      },
    }),

    define('my_offers', {
      description: 'The offers this provider sent on public requests, newest first, with their status.',
      input: z.object({}),
      run: async () => {
        const { applications } = await require('../../services/marketplace.service').getMyApplications(user._id, { limit: '5', marketplaceOnly: 'true' });
        if (!applications.length) return { offers: [], note: 'No offers sent yet.' };
        turn.card({
          type: 'list',
          title: t(locale, 'cards.myOffers'),
          items: applications.map((o) => {
            const service = nameOf(o.service, locale);
            return {
              id: String(o.id),
              title: service,
              subtitle: placeOf(o.request?.governorate, o.request?.city, locale),
              meta: [formatMoney(o.price, locale, o.request?.currency), formatWhen(o.availableAt, locale)].filter(Boolean),
              badge: badge(locale, 'offer', o.status, { sent: 'brand', accepted: 'success', closed: 'neutral', withdrawn: 'neutral' }),
              href: '/provider/requests',
              ...(o.canWithdraw ? { actions: [{ label: t(locale, 'actions.withdraw', { service }), prompt: t(locale, 'actions.withdraw', { service }) }] } : {}),
            };
          }),
        });
        return {
          shown: 'offers list',
          offers: applications.map((o, i) => ({ n: i + 1, offerId: String(o.id), service: nameOf(o.service, locale), price: o.price, when: formatWhen(o.availableAt, locale), status: o.status, canWithdraw: o.canWithdraw })),
        };
      },
    }),

    define('propose_withdraw_offer', {
      description: 'Prepare withdrawing one of the provider\'s offers that the patient has not chosen yet. Confirmation card; nothing happens until Confirm.',
      input: z.object({ offerId: id }),
      run: async ({ offerId }) => {
        const offer = await require('../../services/marketplace.service').getMyApplication(user._id, requireId(offerId, 'offer'));
        if (!offer.canWithdraw) throw problem('NOT_WITHDRAWABLE', 'This offer cannot be withdrawn any more (chosen, closed or already withdrawn).');
        const card = await createAction({
          user, role: 'provider', conversationId: turn.conversationId, type: 'provider.withdraw_offer',
          payload: { offerId: String(offer.id) },
          card: {
            title: t(locale, 'confirm.withdrawOffer'),
            lines: [
              { label: t(locale, 'labels.service'), value: nameOf(offer.service, locale) },
              { label: t(locale, 'labels.time'), value: formatWhen(offer.availableAt, locale) },
              { label: t(locale, 'labels.price'), value: formatMoney(offer.price, locale, offer.request?.currency) },
            ],
          },
        });
        turn.card(card);
        return { shown: 'confirmation card', waitingFor: 'the provider to press Confirm' };
      },
    }),

    define('verification_status', {
      description: 'Where the provider is in activation: registration, documents, interview, activation, and approved services.',
      input: z.object({}),
      run: async () => {
        const v = await require('../../services/verification.service').getVerification(user);
        const notes = [];
        if (v.profile.missing.length) notes.push(`${t(locale, 'progress.requiredMissing')}: ${v.profile.missing.map((key) => t(locale, `missing.${key}`)).join(sep(locale))}`);
        if (v.documents.missing) notes.push(`${t(locale, 'progress.documents')}: ${v.documents.missing} ${t(locale, 'document.missing')}`);
        if (v.documents.rejected) notes.push(`${t(locale, 'progress.documents')}: ${v.documents.rejected} ${t(locale, 'document.rejected')}`);
        if (v.documents.pending) notes.push(`${t(locale, 'progress.documents')}: ${v.documents.pending} ${t(locale, 'document.pending_review')}`);
        if (v.interview.latest?.scheduledAt) notes.push(`${t(locale, 'progress.interview')}: ${formatWhen(v.interview.latest.scheduledAt, locale)}`);
        if (v.verified) notes.push(`${t(locale, 'progress.services')}: ${v.services.approved}`);
        turn.card({
          type: 'progress',
          title: t(locale, 'cards.verification'),
          percent: null,
          steps: v.stages.map((s) => ({
            label: t(locale, `stage.${s.key}`),
            statusLabel: t(locale, `stageStatus.${s.status}`),
            tone: s.status === 'completed' ? 'success' : s.status === 'current' ? 'brand' : 'neutral',
          })),
          notes,
          links: [
            ...(v.verified ? [] : [link(locale, 'setup', '/provider/setup')]),
            ...(v.documents.missing || v.documents.rejected ? [link(locale, 'documents', '/provider/documents')] : []),
            ...(v.interview.latest ? [link(locale, 'assessments', '/provider/assessments')] : []),
          ],
        });
        return {
          verified: v.verified,
          application: v.application.status,
          decisionReason: v.application.decisionReason,
          profileMissing: v.profile.missing,
          documents: { required: v.documents.required, approved: v.documents.approved, pending: v.documents.pending, rejected: v.documents.rejected, missing: v.documents.missing },
          interview: { required: v.interview.required, passed: v.interview.passed, next: v.interview.latest ? { status: v.interview.latest.status, when: formatWhen(v.interview.latest.scheduledAt, locale) } : null },
          services: v.services,
          stages: v.stages,
        };
      },
    }),

    define('my_documents', {
      description:
        'The provider\'s required documents: status, the admin\'s decision and reason, and the automatic check (clear image, name match, document type). ' +
        'Use it when they ask if their files are OK.',
      input: z.object({}),
      run: async () => {
        const docs = await require('../../services/document.service').getRequiredDocumentsStatus(user);
        const DocumentAdvisory = require('../../models/DocumentAdvisory');
        const ids = docs.map((d) => d.documentId).filter(Boolean);
        const advisories = ids.length ? await DocumentAdvisory.find({ _id: { $in: ids }, userId: user._id }).select('state result').lean() : [];
        const adviceOf = new Map(advisories.map((a) => [String(a._id), a]));
        const aiNotes = (advice) => {
          if (!advice) return [];
          if (advice.state === 'queued' || advice.state === 'processing') return [t(locale, 'ai.waiting')];
          if (advice.state !== 'completed' || !advice.result) return [];
          const notes = [];
          if (advice.result.quality === 'review') notes.push(t(locale, 'ai.review'));
          if (advice.result.nameMatch === 'review') notes.push(t(locale, 'ai.nameMismatch'));
          if (advice.result.classification === 'review') notes.push(t(locale, 'ai.typeMismatch'));
          if (!notes.length && advice.result.quality === 'pass') notes.push(t(locale, 'ai.pass'));
          return notes;
        };
        const items = docs.map((d) => {
          const advice = d.documentId ? adviceOf.get(String(d.documentId)) : null;
          const notes = [...(d.status === 'rejected' && d.rejectionReason ? [`${t(locale, 'labels.reason')}: ${d.rejectionReason}`] : []), ...aiNotes(advice)];
          const needsUpload = d.status === 'missing' || d.status === 'rejected';
          return {
            title: locale === 'en' ? d.label : d.labelAr || d.label,
            statusLabel: t(locale, `document.${d.status}`),
            tone: DOCUMENT_TONE[d.status] || 'neutral',
            notes,
            ...(needsUpload ? { action: { label: t(locale, d.status === 'missing' ? 'links.upload' : 'links.replace'), href: '/provider/documents' } } : {}),
          };
        });
        turn.card({ type: 'documents', title: t(locale, 'cards.documents'), items, link: link(locale, 'documents', '/provider/documents') });
        return {
          shown: 'documents card',
          documents: docs.map((d) => {
            const advice = d.documentId ? adviceOf.get(String(d.documentId)) : null;
            return {
              name: d.label, required: d.required, status: d.status, rejectionReason: d.rejectionReason || null,
              automaticCheck: advice?.state === 'completed' ? advice.result : advice ? advice.state : null,
            };
          }),
          note: 'Uploading and replacing happen on the documents page (button on the card). The admin decides; the automatic check only flags problems early.',
        };
      },
    }),

    define('available_services', {
      description: 'Catalog services this provider can apply for (their provider type), with their application status. They apply on the services page.',
      input: z.object({}),
      run: async () => {
        const { items } = await require('../../services/serviceApplication.service').listAvailableServices(user, { limit: '10' });
        if (!items.length) return { services: [], note: 'No services for their provider type yet.' };
        turn.card({
          type: 'list',
          title: t(locale, 'cards.availableServices'),
          items: items.map((s) => ({
            id: String(s.id),
            title: nameOf(s, locale),
            subtitle: truncate(locale === 'en' ? s.shortDescriptionEn || s.shortDescriptionAr : s.shortDescriptionAr || s.shortDescriptionEn, 90),
            meta: [s.minPrice ? `${t(locale, 'labels.from')} ${formatMoney(s.minPrice, locale, s.currency)}` : null].filter(Boolean),
            ...(s.application ? { badge: badge(locale, 'application', s.application.status, { approved: 'success', passed: 'success', rejected: 'error', failed: 'error', revoked: 'neutral', requirements_incomplete: 'warning' }) } : {}),
            href: s.application?.id ? `/provider/applications/${s.application.id}` : '/provider/services',
          })),
          link: link(locale, 'services', '/provider/services'),
        });
        return {
          shown: 'services list',
          services: items.map((s, i) => ({
            n: i + 1, serviceId: String(s.id), name: nameOf(s, locale), applicationStatus: s.application?.status || null,
            missingDocuments: s.readiness?.missingDocuments?.length || 0, experienceMet: s.readiness?.experienceMet, assessment: s.assessmentType,
          })),
        };
      },
    }),
  ];
}

module.exports = { tools };
