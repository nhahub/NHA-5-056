'use strict';
const { createHash } = require('node:crypto');
const MAX_FILE = 5 * 1024 * 1024;
function isImage(buf) {
  return buf.length >= 12 && (buf.subarray(0,3).equals(Buffer.from([255,216,255])) || buf.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10])) || (buf.toString('ascii',0,4)==='RIFF' && buf.toString('ascii',8,12)==='WEBP'));
}
async function downloadEvidence(key, digest, { sign, fetchImpl=fetch, allowPdf=false }) {
  if (!key || !/^[a-f0-9]{64}$/.test(digest || '')) throw new Error('Missing evidence');
  const url = await sign({key, expiresIn:60});
  if (new URL(url).protocol !== 'https:') throw new Error('Invalid storage protocol');
  const response = await fetchImpl(url,{redirect:'error', signal:AbortSignal.timeout(30000)});
  if (!response.ok || !response.body) {
    await response.body?.cancel().catch(() => {});
    throw new Error('Evidence unavailable');
  }
  const reader = response.body.getReader();
  const chunks=[]; let total=0;
  try {
    while (true) {
      const {done,value}=await reader.read(); if(done) break;
      total+=value.length; if(total>MAX_FILE) throw new Error('Evidence exceeds limit');
      chunks.push(Buffer.from(value));
    }
  } finally { await reader.cancel().catch(()=>{}); reader.releaseLock(); }
  const bytes=Buffer.concat(chunks);
  if (createHash('sha256').update(bytes).digest('hex')!==digest) throw new Error('Evidence digest mismatch');
  if (!isImage(bytes) && !(allowPdf && bytes.subarray(0,5).toString()==='%PDF-')) throw new Error('Unsupported AI image');
  return bytes.toString('base64');
}
module.exports={downloadEvidence,isImage,MAX_FILE};
