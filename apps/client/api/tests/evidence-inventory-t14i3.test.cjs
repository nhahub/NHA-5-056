'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');
const {inventory}=require('../scripts/audit-verification-evidence.cjs');
test('evidence inventory only uses bounded count/aggregate reads and returns no sensitive identifiers',async()=>{
 const calls=[];const clock=new Date('2026-12-14T00:00:00Z');
 const db={collection(name){return {aggregate(pipeline,opts){calls.push({name,pipeline,opts});return {toArray:async()=>[{_id:null,total:4,olderThan30Days:2}]};},countDocuments:async(query,opts)=>{calls.push({name,query,opts});return name==='User_Documents'?5:1;}};}};
 const result=await inventory(db,clock);assert.equal(result.readOnly,true);assert.equal(result.supersededProviderSelfies,4);assert.equal(result.supersededOlderThan30Days,2);assert.equal(result.inactiveR2DocumentVersionsOlderThan30Days,5);assert.equal(result.expiredPatientCaptureRows,1);assert.equal(calls.length,3);assert(calls.every(c=>c.opts.maxTimeMS===5000));assert.equal(calls[1].query.isActiveVersion,false);assert.equal(calls[1].query.uploadedAt.$lte.toISOString(),'2026-11-14T00:00:00.000Z');assert(!Object.hasOwn(result,'_id'));assert(!JSON.stringify(result).includes('storageKey'));
});
