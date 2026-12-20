'use strict';
// npm run verification:doctor
// Checks, step by step, that the automatic identity/document checks can run, and says what to fix.
// Safe to paste anywhere: it never prints a secret, a key or a personal file. Uses only synthetic test images.
require('dotenv').config({ path: require('node:path').join(__dirname, '../../.env') });

const ai = require('./client');
const gate = require('./gate');
const status = require('./status');

const ok = (text) => console.log(`  [ok]   ${text}`);
const bad = (text, fix) => {
  console.log(`  [FIX]  ${text}`);
  if (fix) console.log(`         -> ${fix}`);
  problems += 1;
};
let problems = 0;

// A tiny one-page PDF with a line of text (synthetic), with a proper cross-reference table: the AI service opens
// PDFs strictly, so a file without one is refused like a broken upload would be.
const PDF = (() => {
  const content = 'BT /F1 28 Tf 40 130 Td (DOCTOR CHECK 1234) Tj ET';
  const objects = [
    '<</Type/Catalog/Pages 2 0 R>>',
    '<</Type/Pages/Kids[3 0 R]/Count 1>>',
    '<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 260]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>',
    `<</Length ${content.length}>>\nstream\n${content}\nendstream`,
    '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>',
  ];
  let out = '%PDF-1.4\n';
  const offsets = [];
  objects.forEach((body, i) => {
    offsets.push(Buffer.byteLength(out, 'latin1'));
    out += `${i + 1} 0 obj\n${body}\nendobj\n`;
  });
  const xref = Buffer.byteLength(out, 'latin1');
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  out += offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  out += `trailer\n<</Size ${objects.length + 1}/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, 'latin1');
})();

async function testImage() {
  const sharp = require('sharp');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="900" height="560"><rect width="900" height="560" fill="#f4f4f4"/><rect x="40" y="40" width="820" height="480" rx="24" fill="#ffffff" stroke="#333" stroke-width="4"/><text x="90" y="160" font-size="44" font-family="sans-serif" fill="#111">DOCTOR CHECK CARD</text><text x="90" y="260" font-size="36" font-family="sans-serif" fill="#111">Synthetic test 1234</text></svg>`;
  return sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toBuffer();
}

async function main() {
  console.log('Tabibi Go - verification AI doctor\n');
  console.log('1) Settings (apps/client/api/.env)');
  if (!gate.active()) {
    console.log('  [off]  VERIFICATION_AI_REQUIRED=false: nothing is checked automatically.');
    return 0;
  }
  ok(gate.required() ? 'Checks are REQUIRED: a file is accepted only after it passes.' : 'Checks are optional (VERIFICATION_AI_REQUIRED=false, VERIFICATION_AI_ENABLED=true).');
  const config = ai.configuration();
  if (config.problem === 'secret') bad('VERIFICATION_AI_SECRET is missing or shorter than 32 characters.', 'Put the same random secret (32+ characters) in apps/client/api/.env and apps/ai/verification/.env.');
  else if (config.problem) bad('VERIFICATION_AI_URL is not valid.', 'Use VERIFICATION_AI_URL=http://127.0.0.1:8002');
  else ok(`AI service address: ${config.url.origin} (secret is set)`);
  if ((process.env.NATIONAL_ID_HASH_SECRET || '').length >= 32) ok('NATIONAL_ID_HASH_SECRET is set (same card on two accounts is detected).');
  else console.log('  [info] NATIONAL_ID_HASH_SECRET is not set: only the last 4 digits of ID numbers are kept (optional).');
  try {
    if (require('../config/r2').isR2Configured()) ok('Private file storage (R2) is configured.');
    else bad('Private file storage (R2) is not configured; uploads cannot be stored.', 'Fill the R2_* values in apps/client/api/.env.');
  } catch {
    console.log('  [info] Could not read the storage settings.');
  }
  if (config.problem) return finish();

  console.log('\n2) AI service');
  try {
    const res = await fetch(new URL('/health', config.url), { signal: AbortSignal.timeout(8000) });
    const health = await res.json();
    ok(`The service answers (face ${health.faceConfigured ? 'on' : 'OFF'}, text reading ${health.ocrConfigured ? 'on' : 'OFF'}).`);
  } catch {
    bad(`Nothing answers at ${config.url.origin}.`, 'Start it: docker start tabibi-verification-ai  (or the docker run command in docs/verification/AI-Setup-and-Photo-Checks.md)');
    return finish();
  }
  console.log('  ...loading the models (the first time can take a minute)');
  const state = await status.describe({ timeoutMs: 240_000 });
  if (state.problem === 'invalid') {
    // Ask once more to name the exact HTTP answer, so the fix is clear (never prints the secret).
    let code = 'no answer';
    try {
      const res = await fetch(new URL('/ready', config.url), { headers: { authorization: `Bearer ${config.secret}` }, signal: AbortSignal.timeout(240_000) });
      code = `HTTP ${res.status}`;
      await res.body?.cancel().catch(() => {});
    } catch { /* keep "no answer" */ }
    const fix = code === 'HTTP 404'
      ? 'The container runs an OLD image (it has no /ready). Rebuild it from the current code: docker rm -f tabibi-verification-ai, then docker build --build-arg INSTALL_MODELS=true -t tabibi-verification-ai:models apps/ai/verification, then the docker run command again.'
      : 'Send the output of: docker logs --tail 60 tabibi-verification-ai';
    bad(`The AI service gave an unexpected answer to /ready (${code}).`, fix);
    return finish();
  }
  if (state.problem) {
    bad(status.PROBLEMS[state.problem] || state.problem, state.problem === 'rejected' ? 'Copy VERIFICATION_AI_SECRET from apps/ai/verification/.env into apps/client/api/.env, then restart both.' : null);
    return finish();
  }
  for (const [name, label, flag] of [['face', 'Face comparison', 'AI_FACE_ENABLED=true'], ['ocr', 'Text reading (Arabic)', 'AI_OCR_ENABLED=true']]) {
    if (state.models[name] === 'ready') ok(`${label}: ready`);
    else bad(`${label}: ${state.models[name] || 'unknown'}`, state.models[name] === 'off' ? `Set ${flag} in apps/ai/verification/.env, then recreate the container.` : 'Rebuild the models image (docker build --build-arg INSTALL_MODELS=true ...).');
  }

  console.log('\n3) Real checks with synthetic test files');
  const image = (await testImage()).toString('base64');
  try {
    const answer = await ai.post('/v1/document-advisory', { image, mimeType: 'image/jpeg', candidates: [{ key: 'national_id_front', labels: ['National ID front'] }], fullName: '', extract: 'national_id' }, { timeoutMs: 240_000, maxBytes: 8192 });
    if (answer?.version === 't14d-doc-v2') ok(`ID / document photo check works (photo: ${answer.quality}, text: ${answer.ocr}).`);
    else bad('The document check gave an unexpected answer.', 'Rebuild the AI image from the current code.');
  } catch (error) {
    bad(`ID / document photo check: ${status.PROBLEMS[error.reason] || error.reason}.`, error.reason === 'disabled' ? 'Set AI_DOCUMENT_ENABLED=true in apps/ai/verification/.env, then recreate the container.' : null);
  }
  try {
    const answer = await ai.post('/v1/document-advisory', { image: PDF.toString('base64'), mimeType: 'application/pdf', candidates: [{ key: 'license', labels: ['Practice license'] }], fullName: '', extract: 'document' }, { timeoutMs: 240_000, maxBytes: 8192 });
    if (answer?.quality === 'not_checked') bad('PDF documents cannot be checked, so providers cannot upload PDFs.', 'Set AI_PDF_SCAN_ENABLED=true in apps/ai/verification/.env, then recreate the container.');
    else ok('PDF documents can be checked.');
  } catch (error) {
    bad(`PDF check: ${status.PROBLEMS[error.reason] || error.reason}.`);
  }
  try {
    const answer = await ai.post('/v1/identity', { front: image, selfie: image, fullName: 'Doctor Check', birthDate: '' }, { timeoutMs: 240_000, maxBytes: 16_384 });
    const face = answer?.checks?.face_match;
    if (['pass', 'review'].includes(face)) ok('Selfie and face comparison work.');
    else bad(`Selfie / face comparison: ${face || 'no answer'}.`, face === 'not_checked' ? 'Set AI_FACE_ENABLED=true in apps/ai/verification/.env, then recreate the container.' : 'Check the AI container log: docker logs tabibi-verification-ai');
  } catch (error) {
    bad(`Selfie / face comparison: ${status.PROBLEMS[error.reason] || error.reason}.`);
  }
  return finish();
}

function finish() {
  console.log(problems ? `\n${problems} thing(s) to fix. Fix them, restart the Client API, and run this again.` : '\nEverything is ready: identity photos and documents are checked before they are accepted.');
  return problems ? 1 : 0;
}

main().then((code) => { process.exitCode = code; }).catch((error) => {
  console.error('Doctor failed:', error?.code || error?.name || 'Error');
  process.exitCode = 1;
});
