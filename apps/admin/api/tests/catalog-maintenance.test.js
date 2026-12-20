const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { validateCatalogBody } = require('../src/validators/catalogValidator');
function load(file, overrides = {}) {
  const f = path.resolve(__dirname, file); const m = new Module(f, module);
  m.filename = f; m.paths = Module._nodeModulePaths(path.dirname(f));
  const req = m.require.bind(m); m.require = n => Object.hasOwn(overrides,n) ? overrides[n] : req(n);
  m._compile(fs.readFileSync(f,'utf8'),f); return m.exports;
}
const id = n => String(n).padStart(24,'0');
const CAT = id(1), PROF = id(2), STAFF = id(3), ITEM = id(4);
const ctx = { staff: { _id: STAFF } };
const names = { nameAr: 'تمريض منزلي', nameEn: 'Home nursing' };
const complete = { ...names, categoryId: CAT, professionIds:[PROF], descriptionAr:'وصف الخدمة', pricing:{minPrice:250,unit:'visit',estimatedDurationMinutes:45} };
const copy = x => structuredClone(x);
function chain(value) { return { select(){return this}, sort(){return this}, lean:async()=>copy(value), then(resolve,reject){return Promise.resolve(value).then(resolve,reject)} }; }
const mongoose = {trusted:x=>x};
function catalogFixture({category={_id:CAT,code:'nursing',isActive:true}, profession={_id:PROF,status:'active'}, existing}={}) {
  let saved = existing && copy(existing); const audits=[]; let writes=0;
  class Model {
    constructor(data){Object.assign(this,copy(data));this._id ||= ITEM;this.isActive ??= true;}
    set(data){Object.assign(this,copy(data));}
    async save(){writes++;saved=copy({...this});}
    static exists(){return Promise.resolve(false)}
    static findById(){ const doc=saved ? new Model(saved) : null; return { lean:async()=>copy(saved), then:(a,b)=>Promise.resolve(doc).then(a,b) }; }
    static statusOf(d){return d.status || 'published'}
    static isLiveOf(d){return d.status==='published' && d.isActive!==false}
    static assessmentOf(d){return d.assessment || {required:false}}
    static minPriceOf(d){return d.pricing?.minPrice ?? d.priceReference?.min ?? 0}
    static additionalOf(){return []}
  }
  const svc=load('../src/services/serviceCatalogService.js',{
    mongoose, '../models/serviceCatalogModel':Model,
    '../models/serviceCategoryModel':{findById:()=>chain(category),find:()=>chain(category?[category]:[])},
    '../models/professionModel':{find:()=>chain(profession?[profession]:[]),statusOf:p=>p.status},
    '../models/providerServiceAccessModel':{aggregate:async()=>[]}, './auditService':{record:async(_,action)=>audits.push(action)}
  });
  return {svc,audits,get saved(){return saved},get writes(){return writes}};
}
const validated=(body,partial=false)=>validateCatalogBody(body,{partial});
test('T04 minimal draft accepts missing provider selection and nullable duration',()=>{
  const draft=validated({...names,pricing:{minPrice:0,estimatedDurationMinutes:null}});
  assert.equal(draft.status,'draft');assert.deepEqual(draft.professionIds,[]);assert.equal(draft.pricing.estimatedDurationMinutes,null);
});
test('T04 invalid duration or duplicate IDs still rejected',()=>{
  assert.throws(()=>validated({...complete,pricing:{estimatedDurationMinutes:4}}),/5 to 1440/);
  assert.throws(()=>validated({...complete,professionIds:[PROF,PROF]}),/different ids/);
});
test('T04 online assessment writes rejected; practical accepted',()=>{
  assert.throws(()=>validated({...complete,assessment:{required:true,defaultType:'online'}}),/practical/);
  assert.equal(validated({...complete,assessment:{required:true,defaultType:'practical'}}).assessment.defaultType,'practical');
});
test('T04 creates a draft with a generated code and no publication',async()=>{
  const f=catalogFixture(); const row=await f.svc.create(ctx,validated(names));
  assert.equal(row.status,'draft');assert.equal(row.isLive,false);assert.equal(f.writes,1);assert.equal(f.saved.code,'home-nursing');assert.deepEqual(f.audits,['catalog.created']);
});
test('T04 complete create-and-publish writes live service and legacy compatibility values',async()=>{
  const f=catalogFixture();const row=await f.svc.create(ctx,validated({...complete,status:'published',isActive:true}));
  assert.equal(row.isLive,true);assert.equal(f.saved.status,'published');assert.equal(f.saved.priceReference.min,250);assert.deepEqual(f.saved.durationOptions,[45]);assert.deepEqual(f.audits,['catalog.published']);
});
test('T05 incomplete draft stays unchanged on failed publish, all blockers exposed',async()=>{
  const f=catalogFixture({existing:{...names,_id:ITEM,code:'nursing',status:'draft',professionIds:[]}});
  await assert.rejects(()=>f.svc.publish(ctx,ITEM),err=>err.code==='NOT_READY_TO_PUBLISH' && ['category_missing','provider_types_missing','min_price_missing','duration_missing','description_missing'].every(x=>err.details.includes(x)));
  assert.equal(f.writes,0);assert.equal(f.saved.status,'draft');
});
test('T05 a complete draft can publish and becomes active',async()=>{
  const f=catalogFixture({existing:{...complete,_id:ITEM,code:'nursing',status:'draft',isActive:false}});
  const row=await f.svc.publish(ctx,ITEM);assert.equal(row.status,'published');assert.equal(row.isActive,true);assert.equal(row.isLive,true);assert.equal(f.writes,1);assert.deepEqual(f.audits,['catalog.published']);
});
test('T05 direct publish cannot skip completeness by switching service off',async()=>{
  const f=catalogFixture();await assert.rejects(()=>f.svc.create(ctx,validated({...names,status:'published',isActive:false})),{code:'NOT_READY_TO_PUBLISH'});assert.equal(f.writes,0);
});
test('T05 inactive or missing category blocks draft publish',async()=>{
  for(const [category,reason] of [[{_id:CAT,isActive:false},'category_inactive'],[null,'category_not_found']]) {
    const f=catalogFixture({category,existing:{...complete,_id:ITEM,code:'nursing',status:'draft'}});await assert.rejects(()=>f.svc.publish(ctx,ITEM),e=>e.details.includes(reason));assert.equal(f.writes,0);
  }
});
test('T05 stale provider type blocks publish',async()=>{
  const f=catalogFixture({profession:{_id:PROF,status:'draft'},existing:{...complete,_id:ITEM,code:'nursing',status:'draft'}});
  await assert.rejects(()=>f.svc.publish(ctx,ITEM),e=>e.details.includes('provider_types_invalid'));assert.equal(f.writes,0);
});
test('T05 archived service cannot publish',async()=>{
  const f=catalogFixture({existing:{...complete,_id:ITEM,code:'nursing',status:'archived'}});await assert.rejects(()=>f.svc.publish(ctx,ITEM),/archived/);assert.equal(f.writes,0);
});
test('T05 actual client visibility helpers exclude drafts, archived, inactive and future services',()=>{
  class Schema{constructor(){this.statics={}}};Schema.Types={ObjectId:class{},Mixed:class{}};
  const client=load('../../../client/api/src/models/ServiceCatalog.js',{mongoose:{Schema,model:()=>({})}});
  const now=new Date('2026-12-11T00:00:00Z');const row={code:'nursing',status:'published',isActive:true};
  assert.equal(client.isLiveOf(row,now),true);
  for(const changes of [{status:'draft'},{status:'archived'},{isActive:false},{publishAt:'2027-01-01'}])assert.equal(client.isLiveOf({...row,...changes},now),false);
  assert.equal(client.liveFilter(now).$and[0].$or[0].status,'published');
});
const categoryService=load('../src/services/serviceCategoryService.js',{mongoose,'../models/serviceCategoryModel':{},'../models/serviceCatalogModel':{},'./auditService':{}});
test('T06 category validator accepts lowercase and rejects uppercase, malformed codes',()=>{
  assert.equal(categoryService.readBody({...names,code:'home-care'}, {partial:false}).code,'home-care');
  for(const code of ['HOME','x','../home'])assert.throws(()=>categoryService.readBody({...names,code},{partial:false}),/code must/);
});
test('T06 category edit never changes the immutable code',()=>{
  assert.deepEqual(categoryService.readBody({code:'other',isActive:false},{partial:true}),{isActive:false});
});
function professionFixture(existing){
  let saved=existing&&copy(existing),writes=0;
  class Profession {constructor(d){Object.assign(this,copy(d));this._id ||= PROF;}set(d){Object.assign(this,copy(d))}async save(){writes++;this.isActive=this.status==='active';saved=copy({...this})}static statusOf(d){return d.status || (d.isActive?'active':'inactive')}static async create(d){const doc=new Profession(d);await doc.save();return doc}static async findById(){return saved?new Profession(saved):null}}
  const svc=load('../src/services/professionService.js',{mongoose,'../models/professionModel':Profession,'../models/providerProfileModel':{aggregate:async()=>[]},'../models/serviceCatalogModel':{aggregate:async()=>[]},'./auditService':{record:async()=>{}}});
  return {svc,get writes(){return writes},get saved(){return saved}};
}
const doc={key:'license',nameAr:'ترخيص',nameEn:'License',required:true};
test('T07 new provider type starts as a draft and cannot activate without saved requirements',async()=>{
  const f=professionFixture();const type=await f.svc.create(ctx,{...names,code:'home_nursing',status:'draft'});assert.equal(type.status,'draft');assert.equal(f.saved.isActive,false);
  await assert.rejects(()=>f.svc.setActive(ctx,PROF,true),{code:'NOT_READY_TO_ACTIVATE'});assert.equal(f.writes,1);
});
test('T07 configured required document allows activation and registration status',async()=>{
  const f=professionFixture({...names,_id:PROF,code:'home_nursing',status:'draft',isActive:false});
  await f.svc.update(ctx,PROF,{documentRequirements:[doc]});const active=await f.svc.setActive(ctx,PROF,true);
  assert.equal(active.status,'active');assert.equal(active.isActive,true);assert.equal(active.documentRequirements[0].key,'license');assert.equal(active.documentRequirementsSource,'configured');
});
test('T07 active provider type cannot remove all required documents or make all optional',async()=>{
  const f=professionFixture({...names,_id:PROF,code:'home_nursing',status:'active',isActive:true,documentRequirements:[doc]});
  for(const documents of [[],[{...doc,required:false}]])await assert.rejects(()=>f.svc.update(ctx,PROF,{documentRequirements:documents}),{code:'NOT_READY_TO_ACTIVATE'});
  assert.equal(f.writes,0);assert.deepEqual(f.saved.documentRequirements,[doc]);
});
test('T07 deactivation does not remove type or its documents',async()=>{
  const f=professionFixture({...names,_id:PROF,code:'home_nursing',status:'active',isActive:true,documentRequirements:[doc]});const type=await f.svc.setActive(ctx,PROF,false);assert.equal(type.status,'inactive');assert.equal(type.isActive,false);assert.deepEqual(f.saved.documentRequirements,[doc]);
});
test('T06 create and deactivate a category without deleting it or its service links',async()=>{
  let saved; const audits=[];
  class Category {constructor(d){Object.assign(this,copy(d));this._id=CAT}set(d){Object.assign(this,copy(d))}async save(){saved=copy({...this})}static async create(d){const item=new Category(d);await item.save();return item}static async findById(){return saved?new Category(saved):null}}
  const svc=load('../src/services/serviceCategoryService.js',{mongoose,'../models/serviceCategoryModel':Category,'../models/serviceCatalogModel':{aggregate:async()=>[{_id:CAT,n:3}]},'./auditService':{record:async(_,action)=>audits.push(action)}});
  const created=await svc.create(ctx,svc.readBody({...names,code:'home-care',isActive:true},{partial:false}));assert.equal(created.code,'home-care');
  const inactive=await svc.update(ctx,CAT,{isActive:false});assert.equal(inactive.servicesCount,3);assert.equal(inactive.isActive,false);assert.equal(saved.code,'home-care');assert.deepEqual(audits,['category.created','category.deactivated']);
});
test('T07 actual client document rule reads custom configured documents',async()=>{
  const rules=load('../../../client/api/src/services/documentRules.service.js',{
    '../models/ProviderProfile':{findOne:()=>chain({professionId:PROF})},
    '../models/Profession':{findById:()=>chain({documentRequirements:[{...doc,acceptedFormats:['pdf'],maxSizeMb:3,expiryRequired:true}]})},
    '../models/ServiceCatalog':{find:()=>chain([])}
  });
  const actual=await rules.getProviderDocumentRules(id(5));assert.equal(actual[0].type,'license');assert.equal(actual[0].required,true);assert.deepEqual(actual[0].acceptedFormats,['pdf']);assert.equal(actual[0].maxSizeMb,3);assert.equal(actual[0].expiryRequired,true);
});
test('T07 actual client registration filter excludes drafts and inactive provider types',()=>{
  class Schema{constructor(){this.statics={}}index(){}};Schema.Types={ObjectId:class{},Mixed:class{}};
  const model=load('../../../client/api/src/models/Profession.js',{mongoose:{Schema,model:(_,schema)=>schema.statics}});
  assert.deepEqual(model.registrationFilter(),{isActive:true,visibleInRegistration:{$ne:false},status:{$nin:['draft','inactive']}});
});
test('existing admin role guards refuse unauthorized writes',()=>{
  const guards=load('../src/middlewares/authorize.js',{'../services/authService':{}});
  let result;const next=e=>{result=e};
  guards.restrictTo('owner','super-admin')({staff:{role:'admin'}},{},next);assert.equal(result.statusCode,403);
  guards.restrictTo('owner','super-admin')({staff:{role:'owner'}},{},next);assert.equal(result,undefined);
  guards.requirePermission('services')({staff:{hasPermission:()=>false}},{},next);assert.equal(result.statusCode,403);
});
