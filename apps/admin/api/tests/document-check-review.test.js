'use strict';
// The automatic check result stored with a provider document is shown to the reviewer in the advisory shape.
const test = require('node:test');
const assert = require('node:assert/strict');
const { projectCheck } = require('../src/services/documentCheckReview');

test('a checked document shows its checks; a matching type counts as classified', () => {
  const doc = { _id: 'd', documentType: 'license', documentCheck: { quality: 'pass', ocr: 'pass', nameMatch: 'review', matchedType: 'license', assessedAt: '2026-12-17T10:00:00Z' } };
  assert.deepEqual(projectCheck(doc), {
    state: 'completed',
    checks: { quality: 'pass', ocr: 'pass', nameMatch: 'review', classification: 'pass', authenticity: 'not_checked' },
    suggestedKey: 'license',
    finishedAt: '2026-12-17T10:00:00.000Z',
  });
  assert.equal(projectCheck({ ...doc, documentCheck: { ...doc.documentCheck, matchedType: null } }).checks.classification, 'not_checked');
});

test('missing or malformed check data shows nothing', () => {
  assert.equal(projectCheck({ documentType: 'license' }), null);
  assert.equal(projectCheck({ documentType: 'license', documentCheck: { quality: 'great', ocr: 'pass' } }), null);
  assert.equal(projectCheck({ documentType: 'license', documentCheck: { quality: 'pass', ocr: 'pass', nameMatch: '<x>' } }).checks.nameMatch, 'not_checked');
});
