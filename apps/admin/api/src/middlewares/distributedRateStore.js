'use strict';
const { createHmac, randomUUID } = require('node:crypto');
const COLLECTION = 'admin_rate_counters';
const OPTIONS = { timeoutMS: 2500, writeConcern: { w: 'majority' } };

function createStore({ connection, secret }) {
  function collection() {
    if (connection.readyState !== 1 || !connection.db) throw new Error('Counter store unavailable');
    return connection.db.collection(COLLECTION);
  }
  function key(scope, identity) {
    const value = secret();
    if (typeof value !== 'string' || value.length < 32) throw new Error('Counter secret unavailable');
    return createHmac('sha256', value).update(JSON.stringify(['admin-rate-v1', scope, identity])).digest('hex');
  }
  async function increment(scope, identity, windowMs) {
    const id = key(scope, identity), generation = randomUUID();
    const col = collection();
    // Mongo's clock determines the window across replicas, not each API process's clock.
    // TTL is garbage collection only; expired but not yet deleted rows reset atomically here.
    const expired = { $lte: [{ $ifNull: ['$expiresAt', new Date(0)] }, '$$NOW'] };
    const update = [{ $set: {
      count: { $cond: [expired, 1, { $add: ['$count', 1] }] },
      generation: { $cond: [expired, generation, '$generation'] },
      expiresAt: { $cond: [expired, { $add: ['$$NOW', windowMs] }, '$expiresAt'] },
      observedAt: '$$NOW',
    } }];
    let row;
    // Initial concurrent upserts may race on the unique _id (or TTL may remove the row).
    // Retry only a known duplicate-key failure; never retry an ambiguous network write here.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        row = await col.findOneAndUpdate({ _id: id }, update, {
          ...OPTIONS, upsert: true, returnDocument: 'after', includeResultMetadata: false,
        });
        break;
      } catch (error) {
        if (error.code !== 11000 || attempt === 2) throw error;
      }
    }
    if (!row || !Number.isSafeInteger(row.count) || row.count < 1 || typeof row.generation !== 'string' ||
        !(row.expiresAt instanceof Date) || !(row.observedAt instanceof Date) ||
        !Number.isFinite(+row.expiresAt) || !Number.isFinite(+row.observedAt) || row.expiresAt <= row.observedAt) {
      throw new Error('Invalid counter result');
    }
    return { id, generation: row.generation, count: row.count, resetSeconds: Math.max(1, Math.ceil((row.expiresAt - row.observedAt) / 1000)) };
  }
  async function refund(ticket) {
    // A slow successful response from an old window cannot decrement the new one.
    await collection().updateOne({ _id: ticket.id, generation: ticket.generation, count: { $gt: 0 } },
      { $inc: { count: -1 } }, OPTIONS);
  }
  return { increment, refund };
}
module.exports = { createStore, COLLECTION };
