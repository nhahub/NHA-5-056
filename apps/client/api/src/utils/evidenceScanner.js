'use strict';
const net = require('node:net');
const { httpError } = require('./httpError');
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_CONCURRENT = 4;
let active = 0;
const unavailable = () => httpError(503, 'Evidence scanning is temporarily unavailable.', 'EVIDENCE_SCAN_UNAVAILABLE');
// ClamAV clamd INSTREAM. The daemon must be on a trusted private network, never public.
function scanStream(buffer, { host, port = 3310, timeoutMs = 5000 }) {
  if (!Buffer.isBuffer(buffer) || !buffer.length || buffer.length > MAX_BYTES) return Promise.reject(httpError(400, 'Invalid evidence size.', 'INVALID_EVIDENCE_SIZE'));
  return new Promise((resolve, reject) => {
    const socket = net.createConnection({ host, port });
    let settled = false, response = Buffer.alloc(0);
    const finish = (err, result) => {
      if (settled) return;
      settled = true; clearTimeout(timer); socket.destroy();
      err ? reject(err) : resolve(result);
    };
    const timer = setTimeout(() => finish(unavailable()), timeoutMs);
    socket.on('error', () => finish(unavailable()));
    socket.on('end', () => finish(unavailable()));
    socket.on('close', () => finish(unavailable()));
    socket.on('connect', () => {
      const size = Buffer.alloc(4); size.writeUInt32BE(buffer.length);
      socket.write(Buffer.from('zINSTREAM\0')); socket.write(size); socket.write(buffer); socket.write(Buffer.alloc(4));
    });
    socket.on('data', chunk => {
      if (response.length + chunk.length > 1024) return finish(unavailable());
      response = Buffer.concat([response, chunk]);
      const end = response.indexOf(0);
      if (end === -1) return;
      const line = response.subarray(0, end).toString('utf8');
      if (line === 'stream: OK') return finish(null, 'clean');
      if (/^stream: .+ FOUND$/.test(line)) return finish(httpError(422, 'This file cannot be accepted. Please upload a clean copy.', 'EVIDENCE_UNSAFE'));
      return finish(unavailable());
    });
  });
}
async function scanEvidence(buffer) {
  const host = process.env.EVIDENCE_CLAMD_HOST;
  const required = process.env.NODE_ENV === 'production' || process.env.EVIDENCE_SCAN_REQUIRED === 'true' || Boolean(host);
  if (!required) return { scanned: false }; // isolated development only
  const port = Number(process.env.EVIDENCE_CLAMD_PORT || 3310);
  if (!host || !Number.isInteger(port) || port < 1 || port > 65535 || active >= MAX_CONCURRENT) throw unavailable();
  active++;
  try { await scanStream(buffer, { host, port }); return { scanned: true }; }
  finally { active--; }
}
module.exports = { scanStream, scanEvidence };
