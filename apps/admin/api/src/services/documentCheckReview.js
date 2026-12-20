'use strict';
// What the automatic check found when a provider document was accepted (Client API verification-ai/gate.js,
// User_Documents.documentCheck), in the same shape as the background advisory so the same panel shows it.
// Read-only; never part of an approval decision.
const VALUES = new Set(['pass', 'review', 'unavailable', 'not_checked']);
const same = (a, b) => a != null && b != null && String(a) === String(b);
const validDate = (value) => value != null && Number.isFinite(new Date(value).getTime());

function projectCheck(doc) {
  const check = doc?.documentCheck;
  if (!check || !VALUES.has(check.quality) || !VALUES.has(check.ocr)) return null;
  const matched = typeof check.matchedType === 'string' && check.matchedType === doc.documentType;
  return {
    state: 'completed',
    checks: {
      quality: check.quality,
      ocr: check.ocr,
      nameMatch: VALUES.has(check.nameMatch) ? check.nameMatch : 'not_checked',
      classification: matched ? 'pass' : 'not_checked',
      authenticity: 'not_checked',
    },
    suggestedKey: matched ? doc.documentType : null,
    finishedAt: validDate(check.assessedAt) ? new Date(check.assessedAt).toISOString() : null,
  };
}

/** Map of document id -> projection, for the provider's current documents (at most 100, bounded read). */
async function loadDocumentChecks(profile, documents) {
  const out = new Map();
  const userId = profile?.userId?._id || profile?.userId;
  const ids = (documents || []).filter((d) => d.isActiveVersion !== false).map((d) => d._id).slice(0, 100);
  if (!userId || !ids.length) return out;
  const rows = await require('mongoose').connection.collection('User_Documents')
    .find({ _id: { $in: ids }, userId, isActiveVersion: true }, { projection: { userId: 1, documentType: 1, documentCheck: 1 } })
    .maxTimeMS(2000).toArray();
  for (const row of rows) {
    if (!same(row.userId, userId)) continue;
    const projected = projectCheck(row);
    if (projected) out.set(String(row._id), projected);
  }
  return out;
}

module.exports = { projectCheck, loadDocumentChecks };
