'use strict';
// Shared wire contract for independent Client/Admin applications. Keep both copies in sync.
const crypto = require('node:crypto');
const TTL = 120;
const PATH = /^\/uploads\/([a-f0-9]{24})\/([0-9]+-[a-f0-9]{32}\.(?:jpg|jpeg|png|webp|pdf))$/i;
const parsePath = pathname => typeof pathname === 'string' ? PATH.exec(pathname) : null;
const validSecret = secret => typeof secret === 'string' && Buffer.byteLength(secret) >= 32;
const mac = (pathname, expires, secret) => crypto.createHmac('sha256', secret).update(`tabibi-legacy-document-v1\n${pathname}\n${expires}`).digest('hex');
function signLegacyUrl(reference, { origin, secret, now = Math.floor(Date.now()/1000) } = {}) {
  if (!validSecret(secret) || !origin) throw new Error('Legacy document access not configured');
  const url = new URL(reference), trusted = new URL(origin);
  if (!['http:', 'https:'].includes(trusted.protocol) || trusted.username || trusted.password || trusted.pathname !== '/' || trusted.search || trusted.hash || url.origin !== trusted.origin || url.username || url.password || url.search || url.hash || !parsePath(url.pathname) || !Number.isSafeInteger(now)) throw new Error('Invalid legacy document reference');
  const expires = now + TTL;
  url.searchParams.set('exp', String(expires));
  url.searchParams.set('sig', mac(url.pathname, expires, secret));
  return url.href;
}
function verifyLegacyPath(pathname, exp, sig, { secret, now = Math.floor(Date.now()/1000) } = {}) {
  if (!validSecret(secret) || !parsePath(pathname) || typeof exp !== 'string' || !/^\d{1,12}$/.test(exp) || typeof sig !== 'string' || !/^[a-f0-9]{64}$/.test(sig)) return false;
  const expires = Number(exp);
  if (!Number.isSafeInteger(now) || !Number.isSafeInteger(expires) || expires <= now || expires > now + TTL) return false;
  return crypto.timingSafeEqual(Buffer.from(sig,'hex'), Buffer.from(mac(pathname, expires, secret),'hex'));
}
module.exports = { TTL, parsePath, signLegacyUrl, verifyLegacyPath };
