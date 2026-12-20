const {test}=require('node:test');const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {candidatesFor,sanitize,makeLimiter,analyze,unavailable}=require('../src/document-ai/preflight');
const candidate={key:'new_license',labels:['Practice license','ترخيص مزاولة المهنة']};
test('dynamic rules are sourced only from missing general requirements',()=>{
 const base={documentType:'new_license',scope:'provider_type',status:'missing',label:'Practice license',labelAr:'ترخيص مزاولة المهنة'};
 assert.deepEqual(candidatesFor([base,{...base,documentType:'service_license',scope:'service'},{...base,documentType:'approved_license',status:'approved'},{...base,documentType:'bad/key'}]),[candidate]);
});
test('unknown suggestions, low quality and unexpected OCR text are never trusted',()=>{
 const good={version:'t14d-doc-v1',quality:'pass',ocr:'pass',suggestedKey:'new_license',text:'secret'};
 assert.deepEqual(sanitize(good,[candidate]),{version:good.version,quality:'pass',ocr:'pass',suggestedKey:'new_license'});
 for(const x of [{suggestedKey:'other'},{quality:'review'},{ocr:'unavailable'}])assert.equal(sanitize({...good,...x},[candidate]).suggestedKey,null);
 assert.deepEqual(sanitize({version:'bad'},[candidate]),unavailable());
});
test('per-process admission limiter disables by default, bounds concurrency and per-account attempts',()=>{
 const old={...process.env};try{delete process.env.PROVIDER_DOCUMENT_AI_ENABLED;const limit=makeLimiter({max:1});
 const invoke=id=>{const res=new EventEmitter();let err;limit({user:{_id:id}},res,e=>err=e);return {res,err};};
 assert.equal(invoke('a').err.statusCode,404);process.env.PROVIDER_DOCUMENT_AI_ENABLED='true';process.env.VERIFICATION_AI_ENABLED='true';
 const first=invoke('a');assert.equal(first.err,undefined);assert.equal(invoke('b').err.statusCode,429);first.res.emit('finish');
 assert.equal(invoke('a').err.statusCode,429);const second=invoke('b');assert.equal(second.err,undefined);first.res.emit('close');assert.equal(invoke('c').err.statusCode,429);second.res.emit('close');
 }finally{for(const k of ['PROVIDER_DOCUMENT_AI_ENABLED','VERIFICATION_AI_ENABLED'])if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}
});
test('manual PDF fallback, safe upstream request, bounded response and outage fallback',async()=>{
 const old={...process.env};try{process.env.VERIFICATION_AI_SECRET='a'.repeat(40);process.env.VERIFICATION_AI_URL='http://127.0.0.1:8002';
 const file={mimetype:'image/png',buffer:Buffer.from('synthetic')};
 assert.deepEqual(await analyze({...file,mimetype:'application/pdf'},[candidate],{fetchImpl:()=>{throw Error('must not call')}}),unavailable());
 const answer=await analyze(file,[candidate],{fetchImpl:async(url,opts)=>{assert.equal(url.href,'http://127.0.0.1:8002/v1/document');assert.equal(opts.redirect,'error');assert.equal(opts.headers.authorization,'Bearer '+'a'.repeat(40));assert.deepEqual(JSON.parse(opts.body).candidates,[candidate]);return new Response(JSON.stringify({version:'t14d-doc-v1',quality:'pass',ocr:'pass',suggestedKey:'new_license'}));}});assert.equal(answer.suggestedKey,'new_license');
 assert.deepEqual(await analyze(file,[candidate],{fetchImpl:async()=>new Response('x'.repeat(5000))}),unavailable());
 assert.deepEqual(await analyze(file,[candidate],{fetchImpl:async()=>{throw Error('outage')}}),unavailable());
 process.env.VERIFICATION_AI_URL='http://external.invalid';assert.deepEqual(await analyze(file,[candidate],{fetchImpl:()=>{assert.fail('external HTTP prohibited')}}),unavailable());
 }finally{for(const k of ['VERIFICATION_AI_SECRET','VERIFICATION_AI_URL'])if(old[k]===undefined)delete process.env[k];else process.env[k]=old[k];}
});

test('document preflight releases failed upstream body and returns manual fallback',async()=>{
 const prior=Object.fromEntries(['VERIFICATION_AI_SECRET','VERIFICATION_AI_URL'].map(k=>[k,process.env[k]]));
 try {
  process.env.VERIFICATION_AI_SECRET='a'.repeat(40);process.env.VERIFICATION_AI_URL='http://127.0.0.1:8002';
  let cancelled=false;const stream=new ReadableStream({cancel(){cancelled=true;}});
  const result=await analyze({mimetype:'image/png',buffer:Buffer.from('synthetic')},[candidate],{fetchImpl:async()=>new Response(stream,{status:503})});
  assert.deepEqual(result,unavailable());assert.equal(cancelled,true);
 }finally{for(const [key,value] of Object.entries(prior))if(value===undefined)delete process.env[key];else process.env[key]=value;}
});
