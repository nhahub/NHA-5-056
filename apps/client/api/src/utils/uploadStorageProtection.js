'use strict';
const fs = require('node:fs/promises');
const path = require('node:path');
const { httpError } = require('./httpError');
const { MAX_FILE_BYTES } = require('../middleware/uploadProtection');
const MIN_FREE = 256 * 1024 * 1024;
const LOCAL_USER_BYTES = 500 * 1024 * 1024;
const LOCAL_USER_FILES = 1000;
async function ensureFreeSpace(directory, io = fs) {
  try {
    const { bavail, bsize } = await io.statfs(directory, { bigint: true });
    if (BigInt(bavail) * BigInt(bsize) < BigInt(MIN_FREE + MAX_FILE_BYTES)) throw Error('Low space');
  } catch { throw httpError(503, 'Upload storage temporarily unavailable.', 'UPLOAD_STORAGE_UNAVAILABLE'); }
}
async function ensureLocalUserSpace(root, identity, io = fs) {
  if (!/^[a-f0-9]{24}$/i.test(identity)) throw httpError(401, 'Authentication required.', 'AUTH_REQUIRED');
  await ensureFreeSpace(root, io);
  const dir = path.join(root, identity);
  let bytes = 0, count = 0, handle;
  try {
    let st;
    try { st = await io.lstat(dir); } catch (e) { if (e.code === 'ENOENT') return; throw e; }
    if (!st.isDirectory() || st.isSymbolicLink()) throw Error('Unexpected directory');
    handle = await io.opendir(dir);
    for await (const entry of handle) {
      if (!entry.isFile() || entry.isSymbolicLink()) throw Error('Unexpected entry');
      const file = await io.lstat(path.join(dir, entry.name));
      if (!file.isFile() || file.isSymbolicLink() || !Number.isSafeInteger(file.size) || file.size < 0) throw Error('Unexpected file');
      bytes += file.size; count++;
      // Headroom for two in-flight requests on this process. Not a distributed filesystem quota.
      if (bytes + 2 * MAX_FILE_BYTES > LOCAL_USER_BYTES || count + 2 > LOCAL_USER_FILES) {
        throw httpError(429, 'Local upload storage allowance reached.', 'UPLOAD_STORAGE_QUOTA_EXCEEDED');
      }
    }
  } catch (e) {
    if (e.code === 'UPLOAD_STORAGE_QUOTA_EXCEEDED') throw e;
    throw httpError(503, 'Upload storage temporarily unavailable.', 'UPLOAD_STORAGE_UNAVAILABLE');
  } finally { if (handle) await handle.close().catch(() => {}); }
}
module.exports = { ensureFreeSpace, ensureLocalUserSpace, MIN_FREE, LOCAL_USER_BYTES, LOCAL_USER_FILES };
