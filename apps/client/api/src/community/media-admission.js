'use strict';
const fs = require('node:fs/promises');
const { fail } = require('./policy');
const { ensureFreeSpace } = require('../utils/uploadStorageProtection');
const MAX = 5 * 1024 * 1024;
function checkImage(file) {
  const b = file?.buffer;
  if (!Buffer.isBuffer(b) || b.length < 12 || b.length > MAX) throw fail(400, 'Invalid image');
  const ok = file.mimetype === 'image/jpeg' && b[0] === 255 && b[1] === 216 && b[2] === 255 ||
    file.mimetype === 'image/png' && b.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10])) ||
    file.mimetype === 'image/webp' && b.toString('ascii',0,4) === 'RIFF' && b.toString('ascii',8,12) === 'WEBP';
  if (!ok) throw fail(400, 'Invalid image');
}
function config(env = process.env) {
  const { COMMUNITY_R2_ENDPOINT:endpoint, COMMUNITY_R2_ACCESS_KEY_ID:accessKeyId, COMMUNITY_R2_SECRET_ACCESS_KEY:secretAccessKey, COMMUNITY_R2_BUCKET:bucket, COMMUNITY_R2_PUBLIC_URL:publicUrl } = env;
  try {
    const s3 = new URL(endpoint), pub = new URL(publicUrl);
    if (!bucket || !accessKeyId || !secretAccessKey || !publicUrl ||
      (env.NODE_ENV === 'production' && (!env.R2_BUCKET || !env.R2_ACCESS_KEY_ID)) ||
      bucket === env.R2_BUCKET || bucket === env.CATALOG_MEDIA_R2_BUCKET || accessKeyId === env.R2_ACCESS_KEY_ID || accessKeyId === env.CATALOG_MEDIA_R2_ACCESS_KEY_ID ||
      [s3,pub].some(u => u.protocol !== 'https:' || u.username || u.password || u.search || u.hash || u.pathname !== '/') || s3.origin === pub.origin) throw Error();
    return {endpoint:s3.origin, accessKeyId, secretAccessKey, bucket};
  } catch { throw fail(503, 'Community media storage unavailable'); }
}
async function validateAdmission(file, directory, {env=process.env, io=fs}={}) {
  checkImage(file); config(env);
  try { await io.mkdir(directory,{recursive:true,mode:0o700}); } catch { throw fail(503,'Community media storage unavailable'); }
  await ensureFreeSpace(directory, io);
}
module.exports = { checkImage, config, validateAdmission };
