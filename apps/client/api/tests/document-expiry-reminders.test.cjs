'use strict';
// Reminders before documents expire: the right windows, once per document and date, readable text in both languages.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const reminders = require('../src/services/documentExpiryReminders.service');

const DAY = 86400000;
const NOW = new Date('2026-12-17T08:00:00Z');
const id = (n) => ({ toString: () => `doc${n}`, valueOf: () => n });

// A tiny in-memory "collection" that understands the filters the service sends.
function store(docs) {
  const inRange = (value, range) => value && value > range.$gt && value <= range.$lte;
  return async (filter, fields, limit) => docs
    .filter((d) => d.isActiveVersion !== false)
    .filter((d) => !filter._id || d.n > filter._id.$gt.n)
    .filter((d) => !filter.status || filter.status.$in.includes(d.status))
    .filter((d) => !filter.documentType || filter.documentType.$in.includes(d.documentType))
    .filter((d) => !filter.expiresAt || inRange(d.expiresAt, filter.expiresAt))
    .filter((d) => !filter['cardRead.cardExpiresAt'] || inRange(d.cardRead?.cardExpiresAt, filter['cardRead.cardExpiresAt']))
    .sort((a, b) => a.n - b.n).slice(0, limit)
    .map((d) => ({ ...d, _id: { n: d.n, toString: () => `doc${d.n}` } }));
}
const labelFor = async () => ({ labelAr: 'ترخيص مزاولة المهنة', label: 'practice license' });

test('provider documents: 30 days, 7 days and expired, each once', async () => {
  const docs = [
    { n: 1, userId: 'u1', documentType: 'license', status: 'approved', expiresAt: new Date(NOW.getTime() + 20 * DAY) },
    { n: 2, userId: 'u2', documentType: 'license', status: 'pending_review', expiresAt: new Date(NOW.getTime() + 3 * DAY) },
    { n: 3, userId: 'u3', documentType: 'license', status: 'approved', expiresAt: new Date(NOW.getTime() - 2 * DAY) },
    { n: 4, userId: 'u4', documentType: 'license', status: 'approved', expiresAt: new Date(NOW.getTime() + 90 * DAY) },   // too far
    { n: 5, userId: 'u5', documentType: 'license', status: 'rejected', expiresAt: new Date(NOW.getTime() + 3 * DAY) },    // rejected
    { n: 6, userId: 'u6', documentType: 'license', status: 'approved', expiresAt: new Date(NOW.getTime() - 200 * DAY) },  // long gone
  ];
  const sentKeys = new Set(); const notes = [];
  const notify = async (n) => { if (sentKeys.has(n.eventKey)) return null; sentKeys.add(n.eventKey); notes.push(n); return n; };
  assert.equal(await reminders.tick({ now: NOW, find: store(docs), notify, labelFor }), 3);
  assert.deepEqual(notes.map((n) => [n.userId, n.type]), [['u1', 'document_expires_30d'], ['u2', 'document_expires_7d'], ['u3', 'document_expired']]);
  assert.match(notes[0].body, /ترخيص مزاولة المهنة هينتهي يوم/);
  assert.match(notes[0].bodyEn, /^Your practice license expires on 6 January 2027\./);
  assert.equal(notes[0].role, 'provider');
  // a second pass sends nothing new
  assert.equal(await reminders.tick({ now: NOW, find: store(docs), notify, labelFor }), 0);
  // a week later the first document moves to the 7-day window: one new reminder
  assert.equal(await reminders.tick({ now: new Date(NOW.getTime() + 14 * DAY), find: store(docs), notify, labelFor }), 2);
});

test('patients: one reminder per card date, even when front and back both show it', async () => {
  const date = new Date(NOW.getTime() + 10 * DAY);
  const docs = [
    { n: 1, userId: 'p1', documentType: 'national_id_back', cardRead: { cardExpiresAt: date } },
    { n: 2, userId: 'p1', documentType: 'national_id_front', cardRead: { cardExpiresAt: date } },
    { n: 3, userId: 'p2', documentType: 'national_id_back', cardRead: { cardExpiresAt: new Date(NOW.getTime() - DAY) } },
  ];
  const notes = [];
  await reminders.tick({ now: NOW, find: store(docs), notify: async (n) => { notes.push(n); return n; }, labelFor });
  assert.deepEqual(notes.map((n) => [n.userId, n.type, n.role]), [['p1', 'document_id_card_expires_30d', 'patient'], ['p2', 'document_id_card_expired', 'patient']]);
  assert.match(notes[0].body, /بطاقة الرقم القومي اللي رفعتها هتنتهي يوم/);
});

test('more documents than one page are all reached', async () => {
  const docs = Array.from({ length: 450 }, (_, i) => ({ n: i + 1, userId: `u${i}`, documentType: 'license', status: 'approved', expiresAt: new Date(NOW.getTime() + 3 * DAY) }));
  let count = 0;
  await reminders.tick({ now: NOW, find: store(docs), notify: async (n) => { count += 1; return n; }, labelFor });
  assert.equal(count, 450);
});

test('the notification fits the account category and model', () => {
  const { categoryPattern } = require('../src/utils/notificationPolicy');
  const pattern = new RegExp(categoryPattern('account'));
  for (const type of ['document_expires_30d', 'document_expires_7d', 'document_expired', 'document_id_card_expired']) assert.match(type, pattern);
  const Notification = require('../src/models/Notification');
  const n = new Notification({ userId: '64b000000000000000000001', role: 'provider', type: 'document_expired', title: 't', body: 'b', referenceType: 'verification' });
  assert.equal(n.validateSync(), undefined);
});
