'use strict';
// Isolated regression: execute the real ranking service with in-memory model doubles.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const id = n => String(n).padStart(24, '0');
const LIVE = id(20000), ARCHIVED = id(20001), NURSE = id(20002);
const context = { governorate: 'giza', area: 'dokki', coordinates: null, careNeeds: ['wound_care'], needProfessions: ['nurse'], conditionWords: [] };
function harness({ failRatings = false, empty = false } = {}) {
  const rows = empty ? [] : Array.from({ length: 1001 }, (_, i) => ({
    _id: id(i+1), userId: id(i+3000), fullName: `Provider ${i+1}`, professionId: NURSE,
    isApproved: i !== 996, isAvailable: i !== 997, yearsOfExperience: i === 1000 ? 30 : 5,
    serviceArea: [{ governorate: i < 500 ? 'cairo' : 'giza', city: 'Dokki' }]
  }));
  // Provider 996 inactive, 997 unapproved, 998 unavailable, 999 archived-only, 1000 no access.
  const accesses = rows.filter((_,i) => i !== 999).map((p,i) => ({providerId:p._id,catalogId:p._id === id(999) ? ARCHIVED : LIVE,status:'approved'}));
  const catalogs = [{_id:LIVE,status:'published',nameEn:'Wound care',careNeeds:['wound_care'],professionIds:[NURSE]}, {_id:ARCHIVED,status:'archived',professionIds:[NURSE]}];
  const profession = {_id:NURSE, code:'nurse',nameEn:'Nurse'};
  const metrics = { profiles: [], active: [], ratings: [] };
  function query(rows) { let current=rows; return {select(){return this},limit(n){current=current.slice(0,n);return this},async lean(){return current}}; }
  const file = path.resolve(__dirname,'../src/services/matching.service.js');
  const m = new Module(file,module); m.filename=file; m.paths=Module._nodeModulePaths(path.dirname(file));
  const overrides = {
    mongoose:{Types:{ObjectId:class {constructor(value){this.value=value} toString(){return this.value}}}},
    '../models/PatientProfile':{}, '../models/CatalogCategory':{},
    '../models/Profession':{find:f=>query(f._id.$in.includes(NURSE)?[profession]:[])},
    '../models/ServiceCatalog':{find:f=>query(catalogs.filter(c=>f._id.$in.includes(c._id))),isLiveOf:c=>c.status==='published'},
    '../models/ServiceAccess':{find:f=>query(accesses.filter(a=>a.status===f.status&&(!f.catalogId||a.catalogId===f.catalogId)))},
    '../models/ProviderProfile':{find:f=>{metrics.profiles.push(f._id.$in.length);return query(rows.filter(p=>f._id.$in.includes(p._id)&&p.isApproved===f.isApproved&&(!f.isAvailable||p.isAvailable!==false)&&(!f.fullName||f.fullName.test(p.fullName))&&(!f.professionId||String(f.professionId)===p.professionId)&&(!f.yearsOfExperience||p.yearsOfExperience>=f.yearsOfExperience.$gte)).reverse())}},
    './providerEligibility.service':{ELIGIBLE_ACCESS_FILTER:{status:'approved'},coverageOf:p=>p.serviceArea.map(x=>x.governorate),slotsOf:()=>[],activeUserIds:async ids=>{metrics.active.push(ids.length);return new Set(ids.filter(x=>x!==id(3995)))}},
    './ratingSummary.service':{batchSummary:async ids=>{metrics.ratings.push(ids.length);if(failRatings)throw Error('fixture rating failure');return new Map(ids.filter(x=>x===id(1001)).map(x=>[x,{ratingAvg:5,ratingCount:20}]))}}
  };
  const req=m.require.bind(m);m.require=n=>Object.hasOwn(overrides,n)?overrides[n]:req(n);m._compile(fs.readFileSync(file,'utf8'),file);
  return {service:m.exports,metrics};
}
test('personalized directory includes late candidates, exact total and bounded joins',async()=>{
  const h=harness();const r=await h.service.rankProviders(context,{query:{governorate:'giza',sort:'experience',limit:'10'}});
  assert.equal(r.total,497);assert.equal(r.items[0].id,id(1001));assert.equal(r.items.length,10);
  for(const sizes of Object.values(h.metrics)){assert.ok(sizes.length>1);assert.ok(Math.max(...sizes)<=200);}
});
test('service-specific ranking filters inactive, unapproved, archived-only, no access and unavailable',async()=>{
  const h=harness();const r=await h.service.rankProviders(context,{catalogId:LIVE,query:{governorate:'giza',available:'true',limit:'50'}});
  assert.equal(r.total,496);assert.equal(r.items[0].id,id(1001));
  const all=await h.service.rankProviders(context,{query:{q:'Provider 999'}});assert.equal(all.total,0);
  for(const n of [996,997,1000])assert.equal((await h.service.rankProviders(context,{query:{q:`Provider ${n}`}})).total,0);
});
test('ties are deterministic across pages; total independent of page',async()=>{
  const h=harness();const q={governorate:'giza',sort:'experience',limit:'10'};
  const a=await h.service.rankProviders(context,{query:q});const b=await h.service.rankProviders(context,{query:{...q,page:'2'}});
  assert.equal(a.total,b.total);assert.equal(new Set([...a.items,...b.items].map(x=>x.id)).size,20);
  assert.deepEqual(a.items.slice(1).map(x=>x.id),Array.from({length:9},(_,i)=>id(501+i)));
  assert.equal(b.items[0].id,id(510));
});
test('rating and experience filters include late provider',async()=>{
  const h=harness();const r=await h.service.rankProviders(context,{query:{minRating:'4.5',minExperience:'20',providerTypeId:NURSE}});
  assert.equal(r.total,1);assert.equal(r.items[0].id,id(1001));assert.equal(r.items[0].ratingAvg,5);
});
test('no candidates returns an empty page without extra joins',async()=>{
  const h=harness({empty:true});const r=await h.service.rankProviders(context,{});assert.equal(r.total,0);assert.deepEqual(r.items,[]);assert.deepEqual(h.metrics,{profiles:[],active:[],ratings:[]});
});
test('rating lookup failure propagates instead of returning a misleading partial result',async()=>{
  const h=harness({failRatings:true});await assert.rejects(h.service.rankProviders(context,{}),/fixture rating failure/);
});
