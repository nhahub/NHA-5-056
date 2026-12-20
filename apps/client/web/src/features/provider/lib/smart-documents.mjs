import { documentFileError } from './registration-documents.mjs';
export const MAX_BATCH = 8;
export const missingSlots = items => items.filter(item => item.status === 'missing');
export const fileProblem = (file, slot, expiry) => documentFileError(file, slot, expiry);
export function validateBatch(rows, slots){
 const used = new Set();
 return rows.every(row => {
  if (row.state === 'uploaded') return true;
  const slot=slots.find(s=>s.type===row.key);
  if (!slot || used.has(row.key) || row.duplicate || fileProblem(row.file,slot,row.expiry)) return false;
  used.add(row.key);return true;
 });
}
export async function fingerprint(file){
 if (!globalThis.crypto?.subtle) return null;
 const digest=await crypto.subtle.digest('SHA-256',await file.arrayBuffer());
 return Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
}
