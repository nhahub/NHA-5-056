// Isolated service/middleware/controller tests. A deterministic in-memory model replaces MongoDB.
// When installed, jsonwebtoken is used. If absent, an explicitly labelled HS256 test double
// is used to verify control flow; it is NOT evidence of the installed library or MongoDB behavior.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const Module = require('node:module');
const path = require('node:path');
const fs = require('node:fs');
const policy = require('../src/utils/sessionPolicy');
const cookie = require('../src/utils/sessionCookie');
const IDLE = 30 * 60_000;
const patient = { _id: '100000000000000000000001', role: 'patient', fullName: 'Test Patient', email: 'patient@example.invalid', emailVerified: true, isActive: true };
const provider = { _id: '100000000000000000000002', role: 'provider', fullName: 'Test Provider', email: 'provider@example.invalid', emailVerified: true, isActive: true };
const users = [patient, provider];
const enc = value => Buffer.from(JSON.stringify(value)).toString('base64url');
function mockJWT() {
  const mac = (value, key) => crypto.createHmac('sha256', key).update(value).digest('base64url');
  return {
    sign(payload, key, options) { const iat = Math.floor(Date.now()/1000); const body = `${enc({alg:'HS256',typ:'JWT'})}.${enc({...payload,iat,exp:iat+options.expiresIn})}`; return `${body}.${mac(body,key)}`; },
    verify(token, key, options) { const parts=token.split('.'); if (parts.length!==3 || parts[2]!==mac(`${parts[0]}.${parts[1]}`,key)) throw new Error('bad signature'); const payload=JSON.parse(Buffer.from(parts[1],'base64url')); if (!options.ignoreExpiration && payload.exp<=Math.floor(Date.now()/1000)) throw new Error('expired'); return payload; },
  };
}
let jwt, jwtMode;
try { jwt = require('jsonwebtoken'); jwtMode = 'installed jsonwebtoken'; }
catch { jwt = mockJWT(); jwtMode = 'HS256 test double (jsonwebtoken dependency unavailable)'; }
console.log(`Session tests: in-memory Mongo model; ${jwtMode}. No live API/DB.`);
function load(file, overrides) {
  const full = path.resolve(__dirname,'../src',file);
  const instance = new Module(full, module);
  instance.filename = full; instance.paths = Module._nodeModulePaths(path.dirname(full));
  const original = instance.require.bind(instance);
  instance.require = name => Object.hasOwn(overrides,name) ? overrides[name] : original(name);
  instance._compile(fs.readFileSync(full,'utf8'),full);
  return instance.exports;
}
function createModel() {
  const rows = []; let counter=0;
  function matches(row, filter) { return Object.entries(filter).every(([key,value]) => value && typeof value==='object' && '$gt' in value ? Number(row[key]) > Number(value.$gt) : value===null ? row[key]==null : String(row[key])===String(value)); }
  const copy = row => row ? {...row} : null;
  return { rows,
    async create(input) { const row={...input,_id:(++counter).toString(16).padStart(24,'0'),revokedAt:null}; rows.push(row);return copy(row); },
    findOne(filter) { const get=()=>copy(rows.find(row=>matches(row,filter)));return { then(resolve,reject){return Promise.resolve(get()).then(resolve,reject);},async populate(){const row=get();return row&&{...row,userId:users.find(u=>u._id===row.userId)};} }; },
    async findOneAndUpdate(filter,update){ const row=rows.find(r=>matches(r,filter));if(!row)return null;for(const [key,value] of Object.entries(update.$set||{}))row[key]=value;for(const [key,value] of Object.entries(update.$max||{}))if(Number(row[key])<Number(value))row[key]=value;return copy(row); },
  };
}
function harness(t) {
  t.mock.timers.enable({apis:['Date'],now:new Date('2026-01-01T00:00:00Z')});
  const model=createModel(); const tokens=load('services/token.service.js',{'jsonwebtoken':jwt,'../models/RefreshToken':model});
  const web=load('utils/browserSession.js',{'../services/token.service':tokens});
  const auth=load('middleware/auth.middleware.js',{'../models/User':{findById:async id=>users.find(u=>u._id===id)},'../services/token.service':tokens,'../utils/browserSession':web});
  const controller=load('controllers/auth.controller.js',{'../services/auth.service':{refreshAuthToken:tokens.rotateRefreshToken,logoutUser:tokens.revokeRefreshToken,toPublicUser:u=>({id:u._id,role:u.role})},'../services/token.service':tokens,'../utils/browserSession':web,'../middleware/auth.middleware':auth});
  const tick=ms=>t.mock.timers.tick(ms);
  const response=()=>({statusCode:200,headers:{},cookies:[],cleared:[],status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;},set(key,value){this.headers[key]=value;return this;},cookie(name,value,options){this.cookies.push({name,value,options});return this;},clearCookie(name,options){this.cleared.push({name,options});return this;}});
  const browserRequest=(issued,extra={})=>({method:'POST',headers:{cookie:`${cookie.getSessionCookieName()}=${issued.browserToken}`,'x-tabibi-client':'web','sec-fetch-site':'same-origin','x-tabibi-session-id':issued.session.id,'x-tabibi-session-activity':'1',...extra},body:{}});
  async function authenticate(req) { const res=response();let allowed=false;await auth.authenticate(req,res,()=>{allowed=true;});return {res,allowed}; }
  return {model,tokens,web,auth,controller,tick,response,browserRequest,authenticate};
}
test('30 minute policy and accelerated configuration are validated; deadline bounded by credential expiry',()=>{
  assert.equal(policy.idleTimeoutMs({}),IDLE);assert.equal(policy.idleTimeoutMs({SESSION_IDLE_TIMEOUT:'1'}),60_000);
  for (const value of ['0','-1','NaN','1.5','30m','1441'])assert.throws(()=>policy.idleTimeoutMs({SESSION_IDLE_TIMEOUT:value}));
  assert.equal(+policy.nextIdleDeadline(new Date(100),new Date(IDLE+500),IDLE),IDLE+100);assert.equal(+policy.nextIdleDeadline(new Date(100),new Date(500),IDLE),500);
  assert.deepEqual(policy.liveSessionFilter(new Date(0)),{revokedAt:null,expiresAt:{$gt:new Date(0)},idleExpiresAt:{$gt:new Date(0)}});
});
test('Patient and Provider independently receive one anchored session; access JWT and cookie purposes differ',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(patient),b=await h.tokens.issueSession(provider);assert.equal(h.model.rows.length,2);assert.notEqual(a.session.id,b.session.id);
  for(const [issued,user] of [[a,patient],[b,provider]]){assert.equal(Date.parse(issued.session.idleExpiresAt)-Date.now(),IDLE);assert.equal(h.tokens.decodeSessionCredential(issued.accessToken,'bearer').userId,user._id);assert.equal(h.tokens.decodeSessionCredential(issued.browserToken,'cookie').kind,'client-browser-session');assert.throws(()=>h.tokens.decodeSessionCredential(issued.browserToken,'bearer'),{code:'SESSION_EXPIRED'});assert.equal((await h.authenticate(h.browserRequest(issued))).allowed,true);}
});
test('ordinary authenticated reads do not renew idle; protected operations denied at exact deadline for both roles',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(patient),b=await h.tokens.issueSession(provider);h.tick(IDLE-1);
  for(const issued of [a,b])assert.equal((await h.authenticate(h.browserRequest(issued))).allowed,true);
  h.tick(1);for(const issued of [a,b]){const {allowed,res}=await h.authenticate(h.browserRequest(issued));assert.equal(allowed,false);assert.equal(res.statusCode,401);assert.equal(res.body.code,'SESSION_EXPIRED');}
});
test('browser renewals slide beyond 30 minutes without minting new records or ordinary response cookies',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(patient);for(let i=0;i<6;i++){h.tick(10*60_000);const res=h.response();await h.controller.refreshTokenController(h.browserRequest(a),res);assert.equal(res.statusCode,200);assert.equal(Date.parse(res.body.data.session.idleExpiresAt)-Date.now(),IDLE);assert.equal(res.cookies.length,0);assert.equal(h.model.rows.length,1);assert.equal(res.body.data.tokens,undefined);}
  h.tick(IDLE);const res=h.response();await h.controller.refreshTokenController(h.browserRequest(a),res);assert.equal(res.statusCode,401);assert.equal(res.body.code,'SESSION_EXPIRED');
});
test('parallel browser activity updates same row; late activity cannot revive expired or revoked session',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(patient);const record=h.model.rows[0];h.tick(1000);const earlier=new Date();h.tick(1000);const later=new Date();const exp=new Date(a.session.credentialExpiresAt);
  await Promise.all([h.tokens.renewSessionActivity(record,patient,exp,later),h.tokens.renewSessionActivity(record,patient,exp,earlier)]);assert.equal(+record.idleExpiresAt,+later+IDLE);h.tick(IDLE);await assert.rejects(h.tokens.renewSessionActivity(record,patient,exp),{code:'SESSION_EXPIRED'});
});
test('legacy body-token rotation is atomic: one winner, same record, passive refresh never slides idle',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(patient);h.tick(10*60_000);const results=await Promise.allSettled([h.tokens.rotateRefreshToken(a.refreshToken),h.tokens.rotateRefreshToken(a.refreshToken)]);assert.equal(results.filter(x=>x.status==='fulfilled').length,1);assert.equal(h.model.rows.length,1);const fresh=results.find(x=>x.status==='fulfilled').value;assert.equal(fresh.session.id,a.session.id);assert.equal(fresh.session.idleExpiresAt,a.session.idleExpiresAt);assert.ok(Date.parse(fresh.session.credentialExpiresAt)>Date.parse(a.session.credentialExpiresAt));h.tick(20*60_000);await assert.rejects(h.tokens.rotateRefreshToken(fresh.refreshToken),{code:'SESSION_EXPIRED'});
});
test('explicit non-browser activity can extend idle while preserving legacy token response',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(provider);h.tick(20*60_000);const r=await h.tokens.rotateRefreshToken(a.refreshToken,{activity:true});assert.equal(Date.parse(r.session.idleExpiresAt)-Date.now(),IDLE);assert.equal(r.session.id,a.session.id);assert.equal(r.user.role,'provider');
});
test('browser credential reissues near its rolling credential expiry without making a new session',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(patient);const row=h.model.rows[0];const exp=Date.parse(a.session.credentialExpiresAt);h.tick(exp-Date.now()-60_000);row.idleExpiresAt=new Date(exp);const r=h.response();await h.controller.refreshTokenController(h.browserRequest(a),r);assert.equal(r.statusCode,200);assert.equal(r.cookies.length,1);assert.equal(r.cookies[0].options.httpOnly,true);assert.equal(r.body.data.session.id,a.session.id);assert.ok(Date.parse(r.body.data.session.credentialExpiresAt)>exp);assert.equal(h.model.rows.length,1);assert.equal(h.tokens.decodeSessionCredential(r.cookies[0].value,'cookie').sid,a.session.id);
});
test('cookie login response is persistent, secure in production, and excludes all token material for web',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(patient);const res=h.response();const fields=await h.web.issueCookieResponse({headers:{'x-tabibi-client':'web','sec-fetch-site':'same-origin'}},res,a);assert.deepEqual(Object.keys(fields),['session']);assert.equal(res.cookies[0].options.httpOnly,true);assert.equal(res.cookies[0].options.sameSite,'lax');assert.equal(res.cookies[0].options.path,'/');assert.ok(res.cookies[0].options.maxAge>IDLE);assert.equal(res.headers['Cache-Control'],'no-store');
  const prior=process.env.NODE_ENV;try{process.env.NODE_ENV='production';const secure=h.response();cookie.setSessionCookie(secure,'test-cookie',new Date(Date.now()+IDLE));assert.equal(secure.cookies[0].options.secure,true);}finally{if(prior===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=prior;}
  const legacy=h.response();const old=await h.web.issueCookieResponse({headers:{}},legacy,a);assert.equal(old.tokens.accessToken,a.accessToken);assert.equal(old.tokens.refreshToken,a.refreshToken);assert.equal(legacy.cookies[0].value,a.accessToken);
});
test('browser sign-in replaces the prior browser session, not another device session',async t=>{
  const h=harness(t);const old=await h.tokens.issueSession(patient),other=await h.tokens.issueSession(patient),fresh=await h.tokens.issueSession(provider);const r=h.response();await h.web.issueCookieResponse(h.browserRequest(old),r,fresh);assert.equal((await h.authenticate(h.browserRequest(old))).allowed,false);assert.equal((await h.authenticate(h.browserRequest(other))).allowed,true);assert.equal((await h.authenticate(h.browserRequest(fresh))).allowed,true);
});
test('logout invalidates copied cookie and access/refresh credentials; other independent sessions survive',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(patient),b=await h.tokens.issueSession(provider);const r=h.response();await h.controller.logout(h.browserRequest(a),r);assert.equal(r.statusCode,200);assert.equal(r.cleared.length,1);assert.equal((await h.authenticate(h.browserRequest(a))).res.statusCode,401);assert.equal((await h.authenticate({method:'GET',headers:{authorization:`Bearer ${a.accessToken}`}})).res.statusCode,401);await assert.rejects(h.tokens.rotateRefreshToken(a.refreshToken),{code:'SESSION_EXPIRED'});assert.equal((await h.authenticate(h.browserRequest(b))).allowed,true);
});
test('same-site/cross-site renewal and logout rejected; wrong session id cannot mutate another session',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(patient),b=await h.tokens.issueSession(provider);const original=h.model.rows[0].idleExpiresAt;
  for(const site of ['cross-site','same-site']){const r=h.response();await h.controller.refreshTokenController(h.browserRequest(a,{'sec-fetch-site':site}),r);assert.equal(r.statusCode,403);const out=h.response();await h.controller.logout(h.browserRequest(a,{'sec-fetch-site':site}),out);assert.equal(out.statusCode,403);}
  const r=h.response();await h.controller.refreshTokenController(h.browserRequest(a,{'x-tabibi-session-id':b.session.id}),r);assert.equal(r.statusCode,409);assert.equal(h.model.rows[0].idleExpiresAt,original);assert.equal((await h.authenticate(h.browserRequest(a,{'x-tabibi-session-id':b.session.id}))).res.statusCode,409);
});
test('legacy unanchored access/refresh records and invalid signatures fail closed',async t=>{
  const h=harness(t);const old=jwt.sign({userId:patient._id,role:patient.role},process.env.JWT_ACCESS_SECRET||'default_access_secret_change_in_production',{algorithm:'HS256',expiresIn:900});assert.throws(()=>h.tokens.decodeSessionCredential(old,'cookie'),{code:'SESSION_EXPIRED'});const a=await h.tokens.issueSession(patient);delete h.model.rows[0].idleExpiresAt;await assert.rejects(h.tokens.rotateRefreshToken(a.refreshToken),{code:'SESSION_EXPIRED'});assert.equal((await h.authenticate(h.browserRequest(a))).allowed,false);assert.throws(()=>h.tokens.decodeSessionCredential(a.browserToken+'x','cookie'));
});
test('role authorization remains separate after session check',async t=>{
  const h=harness(t);const a=await h.tokens.issueSession(patient);const req=h.browserRequest(a);assert.equal((await h.authenticate(req)).allowed,true);const r=h.response();let called=false;h.auth.authorizeRoles('provider')(req,r,()=>called=true);assert.equal(r.statusCode,403);assert.equal(called,false);
});
