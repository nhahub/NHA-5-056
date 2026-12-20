const {test}=require('node:test');const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {CHECKS,initialState,sanitizeResult,VERSION}=require('../src/verification-ai/contract');
const {downloadEvidence}=require('../src/verification-ai/evidence');
const all=()=>({version:VERSION,checks:Object.fromEntries(CHECKS.map(k=>[k,'pass'])),recommendation:'verified'});
test('disabled by default; explicit Boolean consent only',()=>{const before=process.env.VERIFICATION_AI_ENABLED;try{delete process.env.VERIFICATION_AI_ENABLED;assert.equal(initialState(true),undefined);process.env.VERIFICATION_AI_ENABLED='true';assert.equal(initialState('true'),undefined);assert.equal(initialState(false),undefined);assert.equal(initialState(true).state,'queued');}finally{if(before===undefined)delete process.env.VERIFICATION_AI_ENABLED;else process.env.VERIFICATION_AI_ENABLED=before;}});
test('untrusted AI cannot claim authenticity, liveness or approval',()=>{const r=sanitizeResult({...all(),name:'sensitive'});assert.equal(r.checks.document_authenticity,'not_checked');assert.equal(r.checks.active_liveness,'not_checked');assert.equal(r.recommendation,'prechecks_passed');assert.equal(r.name,undefined);});
test('missing expected back quality requires manual review',()=>{const r=all();r.checks.back_quality='not_checked';assert.equal(sanitizeResult(r,true).recommendation,'manual_review');});
test('advisory flags and invalid result',()=>{const r=all();r.checks.face_match='review';assert.equal(sanitizeResult(r).recommendation,'additional_review');r.checks.face_match='verified';assert.throws(()=>sanitizeResult(r));});
const jpeg=Buffer.from([255,216,255,1,2,3,4,5,6,7,8,9]);const hash=b=>createHash('sha256').update(b).digest('hex');const opts=b=>({sign:async()=> 'https://storage.invalid/test',fetchImpl:async()=>new Response(b)});
test('evidence read verifies digest and image signature',async()=>{assert.equal(await downloadEvidence('key',hash(jpeg),opts(jpeg)),jpeg.toString('base64'));await assert.rejects(downloadEvidence('key','0'.repeat(64),opts(jpeg)),/digest mismatch/);const pdf=Buffer.from('%PDF-1234567');await assert.rejects(downloadEvidence('key',hash(pdf),opts(pdf)),/Unsupported/);});
test('evidence read is bounded and rejects non TLS',async()=>{const oversized=Buffer.alloc(5*1024*1024+1);await assert.rejects(downloadEvidence('key',hash(oversized),opts(oversized)),/limit/);await assert.rejects(downloadEvidence('key',hash(jpeg),{...opts(jpeg),sign:async()=> 'http://storage.invalid/test'}),/protocol/);});

test('failed storage response cancels unread response body',async()=>{
 let cancelled=false;const stream=new ReadableStream({cancel(){cancelled=true;}});
 await assert.rejects(downloadEvidence('key',hash(jpeg),{sign:async()=> 'https://storage.invalid/test',fetchImpl:async()=>new Response(stream,{status:503})}),/unavailable/);
 assert.equal(cancelled,true);
});
