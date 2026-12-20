'use strict';
// node scripts/check-provider-documents.cjs [--fix]
// Finds provider documents whose review copy (providerdocuments) no longer matches the uploaded document
// (User_Documents). Any such row makes every later upload of that provider fail ("requires explicit evidence
// reconciliation"). Prints document types and field NAMES only: no names, files or personal data.
// --fix copies the file name and expiry date from the uploaded document into a PENDING review copy (nothing else).
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env') });
// Same DNS as the API on Windows (src/app.js): the Atlas address lookup fails with the default resolver there.
if (process.platform === 'win32') require('node:dns').setServers(['8.8.8.8', '8.8.4.4']);
const mongoose = require('mongoose');
const FIX = process.argv.includes('--fix');
const day = (v) => (v ? new Date(v).getTime() : '');
// The shape of a file reference with ids and names replaced, e.g. "r2:documents/providers/<id>/<type>/<file>.png"
const shape = (ref) => {
  if (!ref) return 'none';
  return String(ref)
    .replace(/^https?:\/\/[^/]+/i, 'http://<host>')
    .replace(/[0-9a-f]{24}/gi, '<id>')
    .replace(/\d{13}-[0-9a-f]{32}/gi, '<file>')
    .replace(/[^/]+(\.[a-z0-9]{2,5})$/i, '<name>$1')
    .slice(0, 160);
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI, { dbName: process.env.MONGO_DB_NAME || 'tabibi_go', autoIndex: false });
  const db = mongoose.connection.db;
  const rows = await db.collection('providerdocuments').find({ serviceAccessId: null, isActiveVersion: { $ne: false } }).toArray();
  let problems = 0, fixed = 0;
  for (const row of rows) {
    const source = await db.collection('User_Documents').findOne({ _id: row._id });
    if (!source) continue;
    if (source.isActiveVersion === false) continue;
    // Exactly what the bridge compares (providerDocument.service buildFileUrl)
    const fileUrl = source.storageProvider === 'r2' && source.storageKey ? source.storageKey
      : source.fileUrl && /^https?:\/\//i.test(source.fileUrl) ? source.fileUrl
      : require('../src/utils/localFileUrl').localFileUrl(source);
    const uploadsPath = (ref) => { const m = /^https?:\/\/[^/]+(\/uploads\/.+)$/i.exec(String(ref || '')); return m ? decodeURIComponent(m[1]) : null; };
    const hostOnly = row.fileUrl !== fileUrl && uploadsPath(row.fileUrl) && uploadsPath(row.fileUrl) === uploadsPath(fileUrl);
    const diff = [];
    if (row.fileUrl !== fileUrl) diff.push(`file (review copy ${shape(row.fileUrl)} | upload ${source.storageProvider || '?'}:${shape(fileUrl)}${hostOnly ? ' | SAME FILE, only the server address differs' : ''})`);
    if (row.fileName !== source.originalFileName) diff.push('fileName');
    if (row.requirementKey !== source.documentType) diff.push('documentType');
    if (String(day(row.expiresAt)) !== String(day(source.expiresAt))) diff.push(`expiresAt (review copy ${row.expiresAt ? new Date(row.expiresAt).toISOString().slice(0, 10) : 'none'}, upload ${source.expiresAt ? new Date(source.expiresAt).toISOString().slice(0, 10) : 'none'})`);
    if (!diff.length) continue;
    problems += 1;
    console.log(`- provider ${String(row.providerId).slice(-6)} | ${source.documentType} | review status ${row.status} | differs: ${diff.join(', ')}`);
    const safe = diff.every((d) => d === 'fileName' || d.startsWith('expiresAt'));
    if (FIX && safe && row.status === 'pending') {
      await db.collection('providerdocuments').updateOne({ _id: row._id, status: 'pending' }, { $set: { fileName: source.originalFileName, expiresAt: source.expiresAt || null } });
      fixed += 1;
      console.log('  fixed');
    } else if (FIX) {
      console.log('  not fixed automatically (send this line to Claude)');
    }
  }
  console.log(problems ? `\n${problems} mismatched document(s)${FIX ? `, ${fixed} fixed` : ''}.` : '\nNo mismatched documents.');
  await mongoose.disconnect();
})().catch(async (error) => {
  console.error('Check failed:', error.name, error.code || '');
  await mongoose.disconnect().catch(() => {});
  process.exitCode = 1;
});
