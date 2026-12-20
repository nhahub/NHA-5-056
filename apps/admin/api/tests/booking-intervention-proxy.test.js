const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const interventionService = require('../src/services/clientBookingInterventionService');

const originalFetch = global.fetch;
const originalEnv = {
  CLIENT_API_INTERNAL_URL: process.env.CLIENT_API_INTERNAL_URL,
  INTERNAL_SERVICE_SECRET: process.env.INTERNAL_SERVICE_SECRET,
  ADMIN_SERVICE_SECRET: process.env.ADMIN_SERVICE_SECRET,
};
const secret = 'test-only-internal-service-secret';
const bookingId = 'aaaaaaaaaaaaaaaaaaaaaaaa';
const adminId = 'bbbbbbbbbbbbbbbbbbbbbbbb';

test.afterEach(() => {
  global.fetch = originalFetch;
  for (const [key, value] of Object.entries(originalEnv)) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

test('visit-start override is HMAC-signed with the admin identity and exact request body', async () => {
  process.env.CLIENT_API_INTERNAL_URL = 'https://client-api.test';
  process.env.INTERNAL_SERVICE_SECRET = secret;
  delete process.env.ADMIN_SERVICE_SECRET;
  global.fetch = async (url, options) => {
    const requestUrl = new URL(url);
    const body = JSON.parse(options.body);
    const digest = crypto.createHash('sha256').update(options.body).digest('hex');
    const signed = [
      options.method,
      requestUrl.pathname,
      options.headers['x-internal-timestamp'],
      options.headers['x-internal-nonce'],
      options.headers['x-internal-caller'],
      options.headers['x-admin-id'],
      digest,
    ].join(':');
    const expected = crypto.createHmac('sha256', secret).update(signed).digest('hex');

    assert.equal(requestUrl.pathname, `/api/internal/reviews/bookings/${bookingId}/visit-start/override`);
    assert.equal(options.method, 'PATCH');
    assert.equal(options.headers['x-admin-id'], adminId);
    assert.match(options.headers['x-internal-nonce'], /^[A-Za-z0-9_-]+$/);
    assert.equal(options.headers['x-internal-signature'], expected);
    assert.deepEqual(body, { reason: 'Patient device could not display the QR code.' });
    return { ok: true, status: 200, json: async () => ({ success: true, data: { status: 'in_progress' } }) };
  };

  const result = await interventionService.overrideVisitStart(bookingId, adminId, 'Patient device could not display the QR code.');
  assert.deepEqual(result, { status: 'in_progress' });
});

test('visit-report decision and reason are sent to the canonical client booking service', async () => {
  process.env.CLIENT_API_INTERNAL_URL = 'https://client-api.test';
  process.env.INTERNAL_SERVICE_SECRET = secret;
  global.fetch = async (url, options) => {
    assert.equal(new URL(url).pathname, `/api/internal/reviews/bookings/${bookingId}/visit-dispute/resolve`);
    assert.deepEqual(JSON.parse(options.body), { decision: 'dismiss', reason: 'Evidence confirms the service was completed.' });
    return { ok: true, status: 200, json: async () => ({ success: true, data: { resolution: 'rejected' } }) };
  };

  const result = await interventionService.resolveVisitDispute(bookingId, adminId, 'dismiss', 'Evidence confirms the service was completed.');
  assert.deepEqual(result, { resolution: 'rejected' });
});

test('upstream state conflicts remain explicit instead of appearing successful', async () => {
  process.env.CLIENT_API_INTERNAL_URL = 'https://client-api.test';
  process.env.INTERNAL_SERVICE_SECRET = secret;
  global.fetch = async () => ({
    ok: false,
    status: 409,
    json: async () => ({ success: false, code: 'VISIT_DISPUTE_NOT_OPEN', message: 'No open dispute.' }),
  });

  await assert.rejects(
    interventionService.resolveVisitDispute(bookingId, adminId, 'resolve', 'The visit requirements are satisfied.'),
    { statusCode: 409, code: 'VISIT_DISPUTE_NOT_OPEN' },
  );
});

test('a visit review note is sent to the client booking service; a closed review stays a conflict', async () => {
  process.env.CLIENT_API_INTERNAL_URL = 'https://client-api.test';
  process.env.INTERNAL_SERVICE_SECRET = secret;
  global.fetch = async (url, options) => {
    assert.equal(new URL(url).pathname, `/api/internal/reviews/bookings/${bookingId}/visit-review/acknowledge`);
    assert.equal(options.method, 'PATCH');
    assert.deepEqual(JSON.parse(options.body), { note: 'Called the patient; the short visit was a quick injection.' });
    return { ok: true, status: 200, json: async () => ({ success: true, data: { visitReview: { note: 'ok' } } }) };
  };
  const result = await interventionService.acknowledgeVisitReview(bookingId, adminId, 'Called the patient; the short visit was a quick injection.');
  assert.deepEqual(result, { visitReview: { note: 'ok' } });

  global.fetch = async () => ({
    ok: false,
    status: 409,
    json: async () => ({ success: false, code: 'VISIT_REVIEW_NOT_OPEN', message: 'This visit has no open review.' }),
  });
  await assert.rejects(
    interventionService.acknowledgeVisitReview(bookingId, adminId, 'Called the patient; the short visit was a quick injection.'),
    { statusCode: 409, code: 'VISIT_REVIEW_NOT_OPEN' },
  );
});

test('the bookings list accepts only known visit-review filters and the note length is checked', () => {
  const validator = require('../src/validators/bookingValidator');
  const run = (middleware, req) => new Promise((resolve) => middleware(req, {}, (error) => resolve(error || null)));
  return Promise.all([
    run(validator.list, { query: { visitReview: 'pending' } }).then((error) => assert.equal(error, null)),
    run(validator.list, { query: { visitReview: 'later' } }).then((error) => assert.equal(error?.statusCode, 400)),
    run(validator.visitReviewAcknowledgement, { body: { note: 'too short' } }).then((error) => assert.equal(error?.statusCode, 400)),
    run(validator.visitReviewAcknowledgement, { body: { note: 'Reviewed with the provider, all fine.' } }).then((error) => assert.equal(error, null)),
  ]);
});
