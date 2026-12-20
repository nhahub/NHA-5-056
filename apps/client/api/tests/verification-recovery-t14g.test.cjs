const {test}=require('node:test');
const assert=require('node:assert/strict');
const R=require('../src/verification-ai/recovery');
function fixture(counts, kinds=['patient','provider','document']){
 const added=[],calls=[];
 const queue={getJobCounts:async()=>counts,add:async(name,data,opts)=>{added.push({name,data,opts});}};
 const lanes=kinds.map(kind=>({kind,find:async limit=>{calls.push([kind,limit]);return Array.from({length:limit},(_,i)=>({_id:`id${i}`}));}}));
 return {queue,lanes,added,calls};
}
test('bounded delivery and fair allocation among independent lanes',async()=>{
 const f=fixture({wait:2,active:1,delayed:0,paused:0});
 assert.equal(await R.deliver(f.queue,f.lanes),9);
 assert.deepEqual(f.calls,[['patient',3],['provider',3],['document',3]]);
 assert.equal(new Set(f.added.map(j=>j.opts.jobId)).size,9);
 for(const j of f.added)assert.deepEqual(Object.keys(j.data).sort(),['id','kind']);
});
test('full or pre-existing overfull queue does not add jobs',async()=>{
 for(const wait of [12,100]){const f=fixture({wait});assert.equal(await R.deliver(f.queue,f.lanes),0);assert.equal(f.calls.length,0);}
 assert.throws(()=>R.availableSlots({wait:-1}));
});
test('one available slot rotates between patient, provider and document',async()=>{
 for(let i=0;i<3;i++){const f=fixture({active:1,wait:10});await R.deliver(f.queue,f.lanes,i);assert.equal(f.added[0].data.kind,f.lanes[i].kind);}
});
test('empty lane leaves its capacity for the other lanes',async()=>{
 const f=fixture({wait:6});f.lanes[0].find=async()=>[];
 assert.equal(await R.deliver(f.queue,f.lanes),6);
 assert.deepEqual(f.calls,[['provider',3],['document',3]]);
});
test('only explicit busy response refunds the claim attempt',()=>{
 assert.equal(R.isBusy(new Response('{}',{status:503,headers:{'X-Verification-Capacity':'busy'}})),true);
 for(const status of [429,500,503])assert.equal(R.isBusy(new Response('{}',{status})),false);
 const now=new Date('2026-01-01T00:00:00Z');
 for(const prefix of ['', 'ai.']){const u=R.busyUpdate(now,prefix);assert.equal(u.$inc[prefix+'attempts'],-1);assert.equal(u.$set[prefix+'state'],'queued');assert.equal(+u.$set[prefix+'nextAttemptAt'],+now+30000);assert.equal(u.$unset[prefix+'leaseUntil'],1);}
});
test('bounded JSON reads reject errors, malformed and oversized responses',async()=>{
 assert.deepEqual(await R.readJson(new Response('{"ok":true}'),64),{ok:true});
 await assert.rejects(R.readJson(new Response('unavailable',{status:503}),64),/unavailable/);
 await assert.rejects(R.readJson(new Response('not json'),64));
 await assert.rejects(R.readJson(new Response('a'.repeat(65)),64),/limit/);
});

test('completion guards require the original live lease and unexpired consent at write time',()=>{
 const age=24*60*60*1000, start=new Date('2026-01-01T00:00:00Z'), finish=new Date(+start+600000);
 for(const prefix of ['', 'ai.']){
  const guard=R.liveLease('original',age,finish,prefix);
  assert.equal(guard[prefix+'lease'],'original');assert.equal(guard[prefix+'state'],'processing');
  assert.equal(+guard[prefix+'leaseUntil'].$gt,+finish);
  assert.equal(+guard[prefix+'consentAt'].$gt,+finish-age);
  assert.equal(+guard[prefix+'consentAt'].$lte,+finish);
 }
});
