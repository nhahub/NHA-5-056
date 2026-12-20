'use strict';
// What the AI read from a patient's ID photos, shown to the reviewer beside what the patient entered.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { cardReadReview, cardReadFlags } = require('../src/services/patientCardRead');
const PatientVerification = require('../src/models/patientVerificationModel');

const NOW = new Date('2026-12-17T10:00:00Z');
const read = { birthDate: new Date('1990-05-15T00:00:00Z'), gender: 'male', nationalIdLast4: '4717', cardExpiresAt: new Date('2031-05-14T00:00:00Z'), otherAccounts: 0 };

test('matching details are marked as matching', () => {
  const review = cardReadReview(read, { dateOfBirth: new Date('1990-05-15T00:00:00Z'), gender: 'male' }, NOW);
  assert.deepEqual(review, { birthDate: '1990-05-15', gender: 'male', nationalIdLast4: '4717', cardExpiresAt: '2031-05-14', cardExpired: false, otherAccounts: 0, matches: { birthDate: true, gender: true } });
  assert.deepEqual(cardReadFlags(review), []);
});

test('differences, an expired card and a reused ID are flagged', () => {
  const review = cardReadReview({ ...read, cardExpiresAt: new Date('2025-03-01T00:00:00Z'), otherAccounts: 2 }, { dateOfBirth: '1999-01-01', gender: 'female' }, NOW);
  assert.equal(review.matches.birthDate, false);
  assert.equal(review.matches.gender, false);
  assert.equal(review.cardExpired, true);
  assert.deepEqual(cardReadFlags(review), ['birth_date_differs', 'gender_differs', 'card_expired', 'same_id_other_account']);
});

test('nothing read means nothing shown; unknown values are not compared', () => {
  assert.equal(cardReadReview(undefined), null);
  assert.equal(cardReadReview({}), null);
  const partial = cardReadReview({ gender: 'female' }, {}, NOW);
  assert.deepEqual(partial.matches, { birthDate: null, gender: null });
  assert.deepEqual(cardReadFlags(partial), []);
  assert.equal(cardReadReview({ nationalIdLast4: '12345', gender: 'x' }), null);
});

test('the submission model keeps the shape the Client API writes, and never a full number', () => {
  const doc = new PatientVerification({ patientId: '64b000000000000000000001', idDocumentUrl: 'x', selfieUrl: 'y', cardRead: { ...read, nationalIdLast4: '4717' } });
  assert.equal(doc.validateSync()?.errors?.['cardRead.nationalIdLast4'], undefined);
  const bad = new PatientVerification({ patientId: '64b000000000000000000001', idDocumentUrl: 'x', selfieUrl: 'y', cardRead: { nationalIdLast4: '29005151334717' } });
  assert.ok(bad.validateSync().errors['cardRead.nationalIdLast4']);
});
