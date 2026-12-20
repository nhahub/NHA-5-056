'use strict';
// Real Node fetch -> real Python HTTP service -> production sanitizers.
// Only storage retrieval is a test double; no DB, Redis, user records or external services.
const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {randomBytes,createHash}=require('node:crypto');
const {mkdtemp,readFile,rm}=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const root=path.resolve(__dirname,'../..');
const fromClient=p=>require(path.join(root,'apps/client/api/src',p));
const {downloadEvidence}=fromClient('verification-ai/evidence');
const {readJson}=fromClient('verification-ai/recovery');
const {sanitizeResult}=fromClient('verification-ai/contract');
const advisory=fromClient('document-ai/advisory');
const preflight=fromClient('document-ai/preflight');
const {publicAiReview}=require(path.join(root,'apps/admin/api/src/services/patientAiReview'));
const {evaluatePatientEligibility}=fromClient('services/patientVerificationPolicy');
const secret=randomBytes(32).toString('hex');
let child,folder,base,body;
const envBefore={VERIFICATION_AI_URL:process.env.VERIFICATION_AI_URL,VERIFICATION_AI_SECRET:process.env.VERIFICATION_AI_SECRET};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const sha=b=>createHash('sha256').update(b).digest('hex');
const fixture=async(name,pdf=false)=>{const bytes=await readFile(path.join(folder,name));return downloadEvidence('synthetic',sha(bytes),{sign:async()=> 'https://storage.invalid/fixture',fetchImpl:async()=>new Response(bytes),allowPdf:pdf});};
async function post(route,payload,key=secret,contentType='application/json'){
 return fetch(base+route,{method:'POST',headers:{authorization:`Bearer ${key}`,'content-type':contentType},body:JSON.stringify(payload),signal:AbortSignal.timeout(20000)});
}
before(async()=>{
 folder=await mkdtemp(path.join(os.tmpdir(),'tabibi-ai-http-'));
 child=spawn(process.env.TABIBI_TEST_PYTHON||'python',[ '-u',path.join(__dirname,'ai-http-fixture.py'),folder],{env:{...process.env,VERIFICATION_AI_SECRET:secret,PYTHONDONTWRITEBYTECODE:'1'},stdio:['ignore','pipe','pipe']});
 let output='';
 await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('Local AI startup timeout')),20000);
  const done=(err)=>{clearTimeout(timeout);err?reject(err):resolve();};
  child.on('error',done);child.on('exit',code=>done(Error(`Local AI exited (${code})`)));
  child.stdout.on('data',b=>{output+=b.toString();const match=output.match(/PORT=(\d+)/);if(match){base=`http://127.0.0.1:${match[1]}`;done();}});
  child.stderr.resume();
 });
 let ready=false;for(let i=0;i<100;i++){try{const r=await fetch(base+'/health',{signal:AbortSignal.timeout(500)});if(r.ok){ready=true;break;}}catch{}await sleep(100);}
 assert.ok(ready,'AI server must respond');
 process.env.VERIFICATION_AI_URL=base;process.env.VERIFICATION_AI_SECRET=secret;
 body={front:await fixture('front.png'),back:await fixture('back.png'),selfie:await fixture('selfie.png'),fullName:'Synthetic Test',birthDate:'1990-01-01'};
});
after(async()=>{
 for(const [key,value] of Object.entries(envBefore)){if(value===undefined)delete process.env[key];else process.env[key]=value;}
 if(child&&child.exitCode===null&&child.signalCode===null&&child.pid){await new Promise(resolve=>{const timer=setTimeout(()=>child.kill('SIGKILL'),3000);child.once('exit',()=>{clearTimeout(timer);resolve();});child.kill();});}
 if(folder)await rm(folder,{recursive:true,force:true});
});
test('HTTP liveness does not claim model readiness',async()=>{const r=await fetch(base+'/health');assert.equal(r.headers.get('cache-control'),'private, no-store');assert.deepEqual(await r.json(),{status:'alive',faceConfigured:false,ocrConfigured:false,busy:false});});
test('identity rejects unauthorized and malformed requests',async()=>{assert.equal((await post('/v1/identity',body,'wrong')).status,401);assert.equal((await post('/v1/identity',{...body,fullName:123})).status,400);assert.equal((await post('/v1/identity',body,secret,'text/plain')).status,415);});
test('real quality checks, Node sanitization, Admin projection and booking gate',async()=>{
 const r=await post('/v1/identity',body);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'private, no-store');
 const raw=await readJson(r,16384),result=sanitizeResult(raw,true);
 for(const k of ['front_quality','back_quality','selfie_quality'])assert.equal(result.checks[k],'pass');
 for(const k of ['face_match','ocr','active_liveness','document_authenticity'])assert.equal(result.checks[k],'not_checked');
 assert.equal(result.recommendation,'manual_review');assert.ok(!JSON.stringify(raw).includes(body.fullName));
 const row={status:'pending',evidenceVersion:2,ai:{state:'completed',consentVersion:'t14b-ai-v1',consentAt:new Date(),result}};
 const admin=publicAiReview(row);assert.equal(admin.recommendation,result.recommendation);assert.deepEqual(admin.checks,result.checks);
 const profile={fullName:body.fullName,dateOfBirth:body.birthDate,gender:'male',location:{governorate:'cairo',city:'synthetic'},identityStatus:'pending'};
 assert.equal(evaluatePatientEligibility(profile).bookingEligible,false);assert.equal(evaluatePatientEligibility({...profile,identityStatus:'verified'}).bookingEligible,true);
 assert.equal(publicAiReview({...row,ai:undefined}),null);
});
test('poor quality and malformed image stay advisory',async()=>{const r=await post('/v1/identity',{...body,front:await fixture('blur.png'),selfie:'not-base64'});const result=sanitizeResult(await readJson(r,16384),true);assert.equal(result.checks.front_quality,'review');assert.equal(result.checks.selfie_quality,'unavailable');assert.equal(result.recommendation,'manual_review');});
const candidates=[{key:'license',labels:['Practice license','ترخيص مزاولة المهنة']}];
test('real preflight client -> HTTP image quality, with OCR disabled',async()=>{const file={mimetype:'image/png',buffer:await readFile(path.join(folder,'front.png'))};const r=await preflight.analyze(file,candidates);assert.equal(r.quality,'pass');assert.equal(r.ocr,'not_checked');assert.equal(r.suggestedKey,null);});
test('real PDF extraction and dynamic document result sanitization (Linux)',{skip:process.platform!=='linux'},async()=>{const image=await fixture('synthetic.pdf',true);const r=await post('/v1/document-advisory',{image,mimeType:'application/pdf',candidates,fullName:body.fullName});const raw=await readJson(r,4096);assert.ok(!JSON.stringify(raw).includes(body.fullName));const result=advisory.sanitize(raw,candidates,'license');assert.equal(result.nameMatch,'pass');assert.equal(result.suggestedKey,'license');assert.equal(result.classification,'pass');assert.equal(result.authenticity,'not_checked');});
test('document candidate validation and invalid PDF safe fallback',async()=>{const payload={image:'invalid',mimeType:'application/pdf',candidates,fullName:body.fullName};assert.equal((await post('/v1/document-advisory',{...payload,candidates:[...candidates,...candidates]})).status,400);const r=advisory.sanitize(await readJson(await post('/v1/document-advisory',payload),4096),candidates,'license');assert.equal(r.ocr,'unavailable');assert.equal(r.suggestedKey,null);assert.equal(r.authenticity,'not_checked');});

const {linkedWorkflow}=require('./identity-linked-workflow.cjs');
for(const [label,options,expected] of [
 ['capture receipt through submission, queue delivery, worker HTTP and Admin advisory',{}, {state:'completed',downloads:2}],
 ['no consent keeps submission pending without AI work',{consent:false},{state:'no-consent',downloads:0}],
 ['tampered storage bytes requeue without positive advisory',{storageFault:true},{state:'retry',downloads:1}],
 ['closed review stops processing before inference',{closeBeforeInference:true},{state:'closed',downloads:2}],
]) test('linked '+label,async()=>{
 const old={PATIENT_CAMERA_CAPTURE_REQUIRED:process.env.PATIENT_CAMERA_CAPTURE_REQUIRED,VERIFICATION_AI_ENABLED:process.env.VERIFICATION_AI_ENABLED,PATIENT_ID_BACK_REQUIRED:process.env.PATIENT_ID_BACK_REQUIRED};
 Object.assign(process.env,{PATIENT_CAMERA_CAPTURE_REQUIRED:'true',VERIFICATION_AI_ENABLED:'true',PATIENT_ID_BACK_REQUIRED:'false'});
 try{assert.deepEqual(await linkedWorkflow({front:Buffer.from(body.front,'base64'),selfie:Buffer.from(body.selfie,'base64'),endpoint:base,secret,...options}),expected);}
 finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete process.env[k];else process.env[k]=v;}}
});
