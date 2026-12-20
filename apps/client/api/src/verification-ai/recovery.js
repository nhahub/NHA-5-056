'use strict';
// The database is the work ledger. Redis only delivers IDs; never enqueue evidence.
const MAX_OUTSTANDING = 12;
const SCAN_INTERVAL_MS = 10000;
const BUSY_RETRY_MS = 30000;
const OUTSTANDING_STATES = ['wait', 'active', 'delayed', 'prioritized', 'waiting-children', 'paused'];
function availableSlots(counts, limit = MAX_OUTSTANDING) {
  const total = Object.values(counts).reduce((sum, value) => {
    if (!Number.isSafeInteger(value) || value < 0) throw Error('Invalid queue counts');
    return sum + value;
  }, 0);
  return Math.max(0, limit - total);
}
// Rotate even if a lane is empty or the queue is full. A scan gives each lane a turn.
function rotate(lanes, offset) {
  if (!lanes.length) return [];
  const start = offset % lanes.length;
  return [...lanes.slice(start), ...lanes.slice(0, start)];
}
async function deliver(queue, lanes, offset = 0) {
  let slots = availableSlots(await queue.getJobCounts(...OUTSTANDING_STATES));
  let delivered = 0;
  const ordered = rotate(lanes, offset);
  if (!slots) return delivered;
  // One bounded batch per lane, with a fair share of remaining slots. Existing job IDs
  // deduplicate in BullMQ; counting attempted adds conservatively avoids overfilling.
  for (let i = 0; i < ordered.length && slots > 0; i++) {
    const lane = ordered[i];
    const budget = Math.ceil(slots / (ordered.length - i));
    const rows = await lane.find(budget);
    for (const row of rows.slice(0, budget)) {
      const id = String(row._id);
      await queue.add(lane.kind === 'document' ? 'document' : 'identity', {id, kind:lane.kind}, {
        jobId:lane.kind === 'patient' ? id : `${lane.kind}-${id}`, removeOnComplete:true, removeOnFail:true,
      });
      slots--; delivered++;
    }
  }
  return delivered;
}
// Only the explicit internal busy response is capacity backpressure, not a model failure.
function isBusy(response) {
  return response.status === 503 && response.headers.get('x-verification-capacity') === 'busy';
}
function liveLease(lease, maxAge, now = new Date(), prefix = '') {
  return {[prefix+'state']:'processing',[prefix+'lease']:lease,[prefix+'leaseUntil']:{$gt:now},
    [prefix+'consentAt']:{$gt:new Date(now.getTime()-maxAge),$lte:now}};
}
function busyUpdate(now = new Date(), prefix = '') {
  return {$set:{[prefix+'state']:'queued',[prefix+'nextAttemptAt']:new Date(now.getTime()+BUSY_RETRY_MS)},
    $inc:{[prefix+'attempts']:-1},$unset:{[prefix+'lease']:1,[prefix+'leaseUntil']:1}};
}
async function readJson(response, maxBytes) {
  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(()=>{});
    throw Error('AI unavailable');
  }
  const reader = response.body.getReader(); let size = 0; const chunks = [];
  try {
    while (true) {
      const {done,value}=await reader.read(); if(done) break;
      size+=value.length; if(size>maxBytes) throw Error('AI response exceeds limit');
      chunks.push(Buffer.from(value));
    }
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } finally { await reader.cancel().catch(()=>{}); reader.releaseLock(); }
}
module.exports={MAX_OUTSTANDING,SCAN_INTERVAL_MS,OUTSTANDING_STATES,availableSlots,rotate,deliver,isBusy,liveLease,busyUpdate,readJson};
