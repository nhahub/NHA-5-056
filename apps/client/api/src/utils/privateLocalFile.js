'use strict';
const path = require('node:path');
const fs = require('node:fs/promises');
const { parsePath } = require('./legacyAccess');
const { httpError } = require('./httpError');
const unavailable = () => httpError(404, 'Document not found or access denied.', 'NOT_FOUND');
const ROOT = () => path.resolve(process.env.STORAGE_PATH || path.join(__dirname, '../../storage/documents'));
const types = { jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',pdf:'application/pdf' };
async function resolvePrivateLocalFile(owner, filename, root = ROOT()) {
  if (typeof owner !== 'string' || typeof filename !== 'string' || !parsePath(`/uploads/${owner}/${filename}`)) throw unavailable();
  try {
    const realRoot = await fs.realpath(root);
    const ownerPath = path.join(realRoot, owner);
    const realOwner = await fs.realpath(ownerPath);
    const candidate = path.join(ownerPath, filename);
    const realFile = await fs.realpath(candidate);
    // Reject symlinks (including cross-owner symlinks), non-regular files and paths outside the storage tree.
    if (realOwner !== ownerPath || realFile !== candidate || !(await fs.stat(realFile)).isFile()) throw unavailable();
    return { filePath: realFile, mimeType: types[path.extname(filename).slice(1).toLowerCase()] };
  } catch (_) { throw unavailable(); }
}
async function resolveDocumentLocalFile(doc, root = ROOT()) {
  const owner = String(doc.userId || '');
  const filename = doc.storedFileName || path.basename(String(doc.storageKey || ''));
  // Reject inconsistent legacy metadata instead of following an arbitrary stored absolute path.
  if (doc.storageKey && path.resolve(doc.storageKey) !== path.resolve(root, owner, filename)) throw unavailable();
  return resolvePrivateLocalFile(owner, filename, root);
}
function privateHeaders(res) {
  res.set('Cache-Control','private, no-store');
  res.set('Referrer-Policy','no-referrer');
  res.set('X-Content-Type-Options','nosniff');
}
module.exports = { resolvePrivateLocalFile, resolveDocumentLocalFile, privateHeaders };
