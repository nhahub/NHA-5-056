'use strict';
const crypto = require('node:crypto');
let connection;
function configured() { return Boolean(process.env.INTERNAL_REPLAY_REDIS_URL); }
async function waitUntilReady(client) {
  if (client.status === 'wait') await client.connect();
  else if (client.status !== 'ready') {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        cleanup();
        reject(new Error('Redis connection timed out'));
      }, 2500);
      const cleanup = () => {
        clearTimeout(timeout);
        client.removeListener('ready', onReady);
        client.removeListener('end', onEnd);
      };
      const onReady = () => { cleanup(); resolve(); };
      const onEnd = () => { cleanup(); reject(new Error('Redis connection ended')); };
      client.once('ready', onReady);
      client.once('end', onEnd);
    });
  }
  if (client.status !== 'ready') throw new Error('Redis is not ready');
}
function reserveWith(redis, nonce, until, now = Date.now()) {
  const ttl = until - now;
  if (ttl <= 0) return Promise.resolve(false);
  const key = 'tabibi:internal:nonce:v1:' + crypto.createHash('sha256').update(nonce).digest('hex');
  return Promise.resolve(redis.set(key, '1', 'PX', ttl, 'NX')).then(result => {
    if (result === 'OK') return true;
    if (result === null) return false;
    throw new Error('Invalid replay-store response');
  });
}
function reserve(nonce, until) {
  if (!configured()) throw new Error('Internal replay store not configured');
  if (!connection) {
    const Redis = require('ioredis');
    connection = new Redis(process.env.INTERNAL_REPLAY_REDIS_URL, {
      lazyConnect: true,
      enableOfflineQueue: false, maxRetriesPerRequest: 0, connectTimeout: 2000,
      commandTimeout: 2000, autoResendUnfulfilledCommands: false
    });
    // Avoid logging connection details, which may include credentials.
    connection.on('error', () => {});
  }
  return waitUntilReady(connection).then(() => reserveWith(connection, nonce, until));
}
module.exports = { configured, reserve, reserveWith };
