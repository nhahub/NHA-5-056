const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const { allows, canGrant } = require('../src/security/staffPermissions');
const { PERMISSIONS } = require('../src/constants/roles');
const grant = 'staff_create_admin';
const actor = (role, permissions = []) => ({_id: 'actor', id: 'actor', role, permissions, active: true, hasPermission(p) {return allows(this, p);}});
const ctx = staff => ({staff});
const input = (role='admin', permissions=[]) => ({role, permissions, data:{name:'Test Admin', email:'admin@example.invalid', password:'example-password',passwordConfirm:'example-password',active:false,createdBy:'forged',mfaEnabled:true}});
function load(file, overrides = {}) {
  const filename = path.resolve(__dirname, file), m = new Module(filename, module);
  m.filename = filename; m.paths = Module._nodeModulePaths(path.dirname(filename));
  const req = m.require.bind(m); m.require = n => Object.hasOwn(overrides,n) ? overrides[n] : req(n);
  m._compile(fs.readFileSync(filename,'utf8'),filename); return m.exports;
}
function fixture(initialActor, role='super-admin', permissions=[]) {
  const target = {_id:'target', role, permissions, active:true};
  let currentActor=initialActor;
  const calls = {reads:0, creates:[], updates:[], audits:[], revoked:[]};
  const svc=load('../src/services/staffService.js', {
    mongoose:{}, '../models/staffModel':{
      findById(id) { calls.reads++; if (id==='actor') return Promise.resolve(currentActor); return {select(){return this},setOptions:async()=>target}; },
      create:async data=>{calls.creates.push(data);return {_id:'new',...data};},
      updateOne:async (filter,update)=>{calls.updates.push({filter,update});return {matchedCount:1};},
    }, '../models/sessionModel':{revokeAll:async id=>calls.revoked.push(id)},
    './auditService':{record:async (...args)=>calls.audits.push(args)}, './mfaService':{},
  });
  return {svc,target,calls,setActor(a){currentActor=a;}};
}
const forbidden = {statusCode:403};
for (const [role, grants, expected] of [
 ['owner',[],true],['super-admin',[],false],['super-admin',[grant],true],['super-admin',PERMISSIONS.filter(p=>p!==grant),false],['admin',[grant],false],['guest',[grant],false],
]) test(`create policy ${role} ${grants.includes(grant)?'explicit':'without grant'} => ${expected}`,()=>assert.equal(allows(actor(role,grants),grant),expected));
test('only owner can grant the delegation even when super admin holds it',()=>{
 assert.equal(canGrant(actor('owner'),grant),true);
 for(const role of ['super-admin','admin','guest']) assert.equal(canGrant(actor(role,[grant]),grant),false);
});
test('ungranted super admin rejected by service before reads or writes',async()=>{
 const a=actor('super-admin'),f=fixture(a);await assert.rejects(()=>f.svc.create(ctx(a),input()),forbidden);
 assert.equal(f.calls.reads,0);assert.equal(f.calls.creates.length,0);
});
test('owner creates admin without explicit grant; sensitive input fields are ignored',async()=>{
 const a=actor('owner'),f=fixture(a);await f.svc.create(ctx(a),input());
 assert.equal(f.calls.creates.length,1);assert.equal(f.calls.creates[0].createdBy,'actor');assert.equal(f.calls.creates[0].role,'admin');assert.equal('active' in f.calls.creates[0],false);assert.equal('mfaEnabled' in f.calls.creates[0],false);assert.equal(f.calls.audits[0][1],'staff.created');
});
test('owner may create super admin with explicit delegation',async()=>{
 const a=actor('owner'),f=fixture(a);await f.svc.create(ctx(a),input('super-admin',[grant]));assert.deepEqual(f.calls.creates[0].permissions,[grant]);
});
test('owner cannot place delegation on ordinary admin',async()=>{
 const a=actor('owner'),f=fixture(a);await assert.rejects(()=>f.svc.create(ctx(a),input('admin',[grant])),forbidden);assert.equal(f.calls.creates.length,0);
});
test('granted super admin can create admin only, using explicit held ordinary grants',async()=>{
 const a=actor('super-admin',[grant,'services']),f=fixture(a);await f.svc.create(ctx(a),input('admin',['services']));assert.deepEqual(f.calls.creates[0].permissions,['services']);
 for(const args of [input('owner'),input('super-admin'),input('admin',[grant]),input('admin',['patients']),input('admin',['practical_exams'])]) await assert.rejects(()=>f.svc.create(ctx(a),args),forbidden);
 assert.equal(f.calls.creates.length,1);
});
test('forged ordinary admin grant cannot create staff',async()=>{
 const a=actor('admin',[grant]),f=fixture(a);await assert.rejects(()=>f.svc.create(ctx(a),input()),forbidden);assert.equal(f.calls.creates.length,0);
});
test('fresh actor read catches revocation, deactivation or demotion after middleware',async()=>{
 const a=actor('super-admin',[grant]),f=fixture(a);for(const changed of [actor('super-admin'),null,{...a,active:false},actor('admin',[grant])]){f.setActor(changed);await assert.rejects(()=>f.svc.create(ctx(a),input()),forbidden)}assert.equal(f.calls.creates.length,0);
});
test('fresh actor read catches ordinary grant removal too',async()=>{
 const a=actor('super-admin',[grant,'services']),f=fixture(a);f.setActor(actor('super-admin',[grant]));await assert.rejects(()=>f.svc.create(ctx(a),input('admin',['services'])),forbidden);assert.equal(f.calls.creates.length,0);
});
test('owner grants and revokes on super admin with audit and session invalidation',async()=>{
 const a=actor('owner'),f=fixture(a);await f.svc.updatePermissions(ctx(a),'target',[grant]);assert.deepEqual(f.target.permissions,[grant]);assert.deepEqual(f.calls.updates[0].filter.permissions,[]);await f.svc.updatePermissions(ctx(a),'target',[]);assert.deepEqual(f.target.permissions,[]);assert.deepEqual(f.calls.revoked,['target','target']);assert.equal(f.calls.audits.length,2);assert.deepEqual(f.calls.audits[1][2].meta.previousPermissions,[grant]);
});
test('no granting to an admin via permission patch, even by owner',async()=>{
 for(const a of [actor('owner'),actor('super-admin',[grant])]){const f=fixture(a,'admin');await assert.rejects(()=>f.svc.updatePermissions(ctx(a),'target',[grant]),forbidden);assert.equal(f.calls.updates.length,0)}
});
test('cannot grant to peer or self through permission patch',async()=>{
 const a=actor('super-admin',[grant]),f=fixture(a,'super-admin');await assert.rejects(()=>f.svc.updatePermissions(ctx(a),'target',[grant]),forbidden);assert.equal(f.calls.updates.length,0);
});
test('owner must revoke grant before demoting; no dormant privilege survives demotion',async()=>{
 const a=actor('owner'),f=fixture(a,'super-admin',[grant]);await assert.rejects(()=>f.svc.updateRole(ctx(a),'target','admin'),forbidden);assert.equal(f.calls.updates.length,0);await f.svc.updatePermissions(ctx(a),'target',[]);await f.svc.updateRole(ctx(a),'target','admin');assert.equal(f.target.role,'admin');assert.deepEqual(f.target.permissions,[]);
});
test('ungranted super admin retains ordinary management and explicit grants',async()=>{
 const a=actor('super-admin',['services']),f=fixture(a,'admin');await f.svc.updatePermissions(ctx(a),'target',['services']);assert.deepEqual(f.target.permissions,['services']);
});
// Use real route registration, authorization and validation, mocked authentication and controller/persistence.
function routeFixture() {
 const routes=new Map(), global=[];let reauths=0, created=0;
 const r={use(...h){global.push(...h)},param(){},get(){},patch(){},route(){return {get(){return this},post(...h){routes.set('post',h);return this}}}};
 const guards=load('../src/middlewares/authorize.js',{'../services/authService':{verifyCurrentPassword:async (_,p)=>{reauths++;if(p!=='correct')throw Object.assign(new Error('invalid password'),{statusCode:401})}}});
 const terminal=(req,res)=>{created++;res.finish(201,req.body)};
 load('../src/routes/staffRoutes.js',{'express':{Router:()=>r},'../controllers/staffController':{createStaff:terminal},'../middlewares/authenticate':{protect:(req,res,next)=>req.staff?next():next({statusCode:401})},'../middlewares/authorize':guards,'../middlewares/rateLimiters':{reauthLimiter:(req,res,next)=>next()}});
 const run=(staff,body={})=>new Promise(resolve=>{const stack=[...global,...routes.get('post')].flat();let i=0;const req={staff,body,query:{}},res={locals:{},finish:(status,body)=>resolve({status,body})};const next=e=>{if(e)return resolve({status:e.statusCode||500});const h=stack[i++];if(!h)return resolve({status:500});try{h(req,res,next)}catch(e){next(e)}};next()});
 return {run,get reauths(){return reauths},get created(){return created}};
}
test('POST staff guard rejects anonymous, ordinary admin, and ungranted super admin before reauthentication',async()=>{
 const f=routeFixture();for(const [a,status] of [[null,401],[actor('admin',[grant]),403],[actor('super-admin'),403]])assert.equal((await f.run(a,{currentPassword:'correct',permissions:[grant]})).status,status);assert.equal(f.reauths,0);assert.equal(f.created,0);
});
test('POST staff requires current password and validates/whitelists body',async()=>{
 const f=routeFixture(),a=actor('super-admin',[grant]);assert.equal((await f.run(a,{currentPassword:'wrong'})).status,401);assert.equal((await f.run(a,{currentPassword:'correct',permissions:['fake']})).status,400);const ok=await f.run(a,{currentPassword:'correct',name:'test',active:true,createdBy:'fake'});assert.equal(ok.status,201);assert.equal(ok.body.role,'admin');assert.equal('active' in ok.body,false);assert.equal('createdBy' in ok.body,false);assert.equal(f.created,1);
});
