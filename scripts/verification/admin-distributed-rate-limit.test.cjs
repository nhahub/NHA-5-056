'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const root = path.resolve(__dirname, '../../apps/admin/api/src');
const { createStore, COLLECTION } = require(path.join(root, 'middlewares/distributedRateStore'));
const source = file => fs.readFileSync(path.join(root, file), 'utf8');
function load(file, overrides = {}) {
  const filename = path.join(root, file), m = new Module(filename, module);
  m.filename = filename; m.paths = Module._nodeModulePaths(path.dirname(filename));
  const req = m.require.bind(m); m.require = name => Object.hasOwn(overrides, name) ? overrides[name] : req(name);
  m._compile(source(file), filename); return m.exports;
}
// Deliberate DB double: evaluate the limited set of Mongo update expressions used by the actual store.
// Each command runs atomically in this fake, not a substitute for a real multi-process Mongo test.
function harness() {
  const rows = new Map(), calls = [], refunds = [], ipCalls = [];
  let clock = 1000000, fail = false, failRefund = false, duplicate = false, invalid = false;
  function evaluate(expr, row) {
    if (expr === '$$NOW') return new Date(clock);
    if (typeof expr === 'string' && expr.startsWith('$')) return row[expr.slice(1)];
    if (!expr || typeof expr !== 'object' || expr instanceof Date) return expr;
    const [op, args] = Object.entries(expr)[0];
    if (op === '$cond') return evaluate(args[0], row) ? evaluate(args[1], row) : evaluate(args[2], row);
    if (op === '$ifNull') return evaluate(args[0], row) ?? evaluate(args[1], row);
    if (op === '$lte') return evaluate(args[0], row) <= evaluate(args[1], row);
    if (op === '$add') { const a = evaluate(args[0], row), b = evaluate(args[1], row); return a instanceof Date ? new Date(+a + b) : a + b; }
    throw new Error('Unexpected expression ' + op);
  }
  const col = {
    async findOneAndUpdate(filter, pipeline, options) {
      calls.push({ filter, pipeline, options });
      if (fail) throw Error('synthetic private database error');
      assert.equal(options.upsert, true); assert.equal(options.returnDocument, 'after'); assert.equal(options.includeResultMetadata, false);
      assert.equal(options.timeoutMS, 2500); assert.equal(options.writeConcern.w, 'majority');
      const old = rows.get(filter._id) || { _id: filter._id };
      const next = { ...old, ...Object.fromEntries(Object.entries(pipeline[0].$set).map(([k,v]) => [k,evaluate(v,old)])) };
      rows.set(filter._id, next);
      if (duplicate) { duplicate = false; throw Object.assign(Error('duplicate'), { code: 11000 }); }
      return invalid ? { ...next, count: NaN } : { ...next };
    },
    async updateOne(filter, update, options) {
      refunds.push({ filter, update, options });
      if (failRefund) throw Error('synthetic private refund failure');
      const row = rows.get(filter._id);
      if (row && row.generation === filter.generation && row.count > filter.count.$gt) row.count += update.$inc.count;
    },
  };
  const connection = { readyState: 1, db: { collection(name) { assert.equal(name, COLLECTION); return col; } } };
  const secret = () => 'synthetic shared test secret 1234567890';
  const store = () => createStore({ connection, secret });
  const middleware = () => load('middlewares/rateLimiters.js', {
    mongoose: { connection }, 'express-rate-limit': { ipKeyGenerator(ip) { ipCalls.push(ip); return ip; } },
    './distributedRateStore': { createStore: store },
  });
  return { rows, calls, refunds, ipCalls, connection, store, middleware, advance: n => clock += n,
    fail: () => fail = true, failRefund: () => failRefund = true, duplicate: () => duplicate = true, invalid: () => invalid = true };
}
const request = (ip = '192.0.2.1', id = 'staff-1') => ({ ip, staff: { id }, headers: { 'x-forwarded-for': '203.0.113.99' } });
async function invoke(fn, req = request()) {
  const res = Object.assign(new EventEmitter(), { statusCode: 200, locals: {}, headers: {}, set(k,v) { this.headers[k] = v; return this; } });
  let passed = 0, error;
  await fn(req, res, e => { passed++; error = e; });
  assert.equal(passed, 1);
  return { res, error };
}
async function finish(result, code = 200, wrong = false) {
  result.res.statusCode = code; result.res.locals.wrongPassword = wrong; result.res.emit('finish');
  await new Promise(resolve => setImmediate(resolve));
}
test('two independent middleware instances share a single global cap and expose retry headers', async () => {
  const h = harness(), a = h.middleware(), b = h.middleware();
  const opts = { scope:'global-fixture', windowMs:60000, limit:3 };
  const first = a.createLimiter(opts, h.store()), second = b.createLimiter(opts, h.store());
  const results = await Promise.all([first,second,first,second,first].map(fn => invoke(fn)));
  assert.equal(results.filter(r => !r.error).length, 3);
  for (const r of results.filter(r => r.error)) {
    assert.equal(r.error.statusCode, 429); assert.equal(r.error.code, 'RATE_LIMITED');
    assert.equal(r.res.headers['Retry-After'], '60'); assert.equal(r.res.headers.RateLimit, 'limit=3, remaining=0, reset=60');
  }
  assert.equal(results[0].res.headers['RateLimit-Policy'], '3;w=60');
  assert.equal(h.rows.size,1);
});
test('IP key uses Express-resolved address and library normalization, not forwarded header', async () => {
  const h = harness(), a = h.middleware();
  const limit = a.createLimiter({scope:'ip',windowMs:1000,limit:1},h.store());
  assert.equal((await invoke(limit,request())).error,undefined);
  const req=request();req.headers['x-forwarded-for']='203.0.113.100';
  assert.equal((await invoke(limit,req)).error.statusCode,429);
  assert.equal((await invoke(limit,request('192.0.2.2'))).error,undefined);
  assert.deepEqual(h.ipCalls,['192.0.2.1','192.0.2.1','192.0.2.2']);
});
test('all five policies use independent scopes with existing caps and windows', async () => {
  const h = harness(), a = h.middleware();
  for (const [fn,cap,seconds] of [[a.globalLimiter,Number(process.env.RATE_LIMIT_GLOBAL_MAX)||300,600],[a.loginLimiter,20,900],[a.mfaLimiter,30,900],[a.reauthLimiter,10,900],[a.catalogMediaLimiter,8,60]]) {
    const r=await invoke(fn);assert.equal(r.error,undefined);assert.equal(r.res.headers['RateLimit-Policy'],`${cap};w=${seconds}`);
  }
  assert.equal(h.rows.size,5);
});
test('login and MFA only refund completed successful requests', async () => {
  const h = harness(), a = h.middleware(), b=h.middleware();
  for (const [first, second, limit] of [[a.loginLimiter,b.loginLimiter,20],[a.mfaLimiter,b.mfaLimiter,30]]) {
    for(let i=0;i<limit+2;i++){const r=await invoke(first);assert.equal(r.error,undefined);await finish(r,200);}
    for(let i=0;i<limit;i++){const r=await invoke(second);assert.equal(r.error,undefined);await finish(r,401);}
    assert.equal((await invoke(first)).error.statusCode,429);
  }
});
test('reauth counts only wrong passwords across IPs for the same staff account', async () => {
  const h=harness(), a=h.middleware(), b=h.middleware();
  for(let i=0;i<12;i++){const r=await invoke(a.reauthLimiter);assert.equal(r.error,undefined);await finish(r,403,false);}
  for(let i=0;i<10;i++){const r=await invoke((i%2?a:b).reauthLimiter,request(`192.0.2.${i+1}`));assert.equal(r.error,undefined);await finish(r,401,true);}
  assert.equal((await invoke(b.reauthLimiter,request('192.0.2.55'))).error.statusCode,429);
  assert.equal((await invoke(b.reauthLimiter,request('192.0.2.55','staff-2'))).error,undefined);
});
test('catalog upload counter shared per staff and separate from reauth',async()=>{
  const h=harness(), a=h.middleware(),b=h.middleware();
  for(let i=0;i<8;i++)assert.equal((await invoke((i%2?a:b).catalogMediaLimiter,request(`192.0.2.${i+1}`))).error,undefined);
  assert.equal((await invoke(b.catalogMediaLimiter)).error.statusCode,429);
  assert.equal((await invoke(b.catalogMediaLimiter,request('192.0.2.1','staff-2'))).error,undefined);
  assert.equal((await invoke(b.reauthLimiter)).error,undefined);
});
test('pending, aborted and blocked requests cannot refund counters',async()=>{
  const h=harness(), a=h.middleware(), f=a.createLimiter({scope:'abort',windowMs:1000,limit:2,skipSuccessfulRequests:true},h.store());
  const pending=await invoke(f), aborted=await invoke(f);aborted.res.emit('close');
  const blocked=await invoke(f);assert.equal(blocked.error.statusCode,429);await finish(blocked);
  assert.equal(h.refunds.length,0);await finish(pending);assert.equal(h.refunds.length,1);
  assert.equal([...h.rows.values()][0].count,2);
});
test('expired counter resets atomically without waiting for TTL deletion',async()=>{
  const h=harness(), a=h.store(), b=h.store();const first=await a.increment('login','ip',1000);await b.increment('login','ip',1000);
  h.advance(1000);const fresh=await b.increment('login','ip',1000);
  assert.equal(fresh.count,1);assert.equal(fresh.id,first.id);assert.notEqual(fresh.generation,first.generation);assert.equal(h.rows.size,1);
});
test('late success from previous window cannot reduce current counter',async()=>{
  const h=harness(), a=h.store(), b=h.store();const old=await a.increment('login','ip',1000);
  h.advance(1001);const fresh=await b.increment('login','ip',1000);await a.refund(old);
  assert.equal(h.rows.get(fresh.id).count,1);await b.refund(fresh);await b.refund(fresh);assert.equal(h.rows.get(fresh.id).count,0);
});
test('reset time is determined by database clock and decreases within window',async()=>{
  const h=harness(), a=h.store();assert.equal((await a.increment('global','ip',60000)).resetSeconds,60);
  h.advance(12001);assert.equal((await a.increment('global','ip',60000)).resetSeconds,48);
});
test('first-upsert duplicate race retries and preserves the winning increment',async()=>{
  const h=harness();h.duplicate();const hit=await h.store().increment('global','ip',1000);
  assert.equal(hit.count,2);assert.equal(h.calls.length,2);
});
test('counter stores hashed identities and never the raw address or staff identifier',async()=>{
  const h=harness();await h.store().increment('login','192.0.2.100',1000);await h.store().increment('reauth','staff-private',1000);
  const data=JSON.stringify([...h.rows]);assert.ok(!data.includes('192.0.2.100'));assert.ok(!data.includes('staff-private'));
  for(const key of h.rows.keys())assert.match(key,/^[0-9a-f]{64}$/);
});
test('database errors, disconnected store and malformed responses fail closed with sanitized 503',async()=>{
  for(const mode of ['fail','disconnect','invalid']){const h=harness(), a=h.middleware();if(mode==='disconnect')h.connection.readyState=0;else h[mode]();
    const r=await invoke(a.loginLimiter);assert.equal(r.error.statusCode,503);assert.equal(r.error.code,'RATE_LIMIT_UNAVAILABLE');assert.ok(!r.error.message.includes('private'));assert.equal(h.refunds.length,0);}
});
test('refund error is contained and does not erase failed counts or expose the database error',async t=>{
  const h=harness(), a=h.middleware(), old=console.warn, logs=[];console.warn=(...args)=>logs.push(args.join(' '));t.after(()=>console.warn=old);
  const r=await invoke(a.loginLimiter);h.failRefund();await finish(r);assert.deepEqual(logs,['Admin rate counter refund unavailable']);assert.equal([...h.rows.values()][0].count,1);
});
test('missing staff or secret fails closed before DB write',async()=>{
  const h=harness(), a=h.middleware();const r=await invoke(a.reauthLimiter,{ip:'192.0.2.1'});assert.equal(r.error.statusCode,503);
  const store=createStore({connection:h.connection,secret:()=>''});await assert.rejects(store.increment('global','ip',1000),/secret unavailable/);assert.equal(h.calls.length,0);
});
test('TTL model is registered in the existing index tooling',()=>{
  let captured;class Schema{constructor(fields){this.fields=fields;}index(key,opts){captured={key,opts};}}
  const mongoose={Schema,model:(name,schema,collection)=>({name,schema,collection})};
  const model=load('models/adminRateCounterModel.js',{mongoose});assert.equal(model.collection,COLLECTION);
  assert.deepEqual(captured,{key:{expiresAt:1},opts:{expireAfterSeconds:0}});
  assert.match(source('models/index.js'),/AdminRateCounter: require\('\.\/adminRateCounterModel'\)/);assert.match(source('scripts/dbIndexes.js'),/\.\.\.require\('\.\.\/models'\)/);
});
test('existing route order and public health bypass preserved; no memory limiter remains in Admin source',()=>{
  const app=source('app.js'), auth=source('routes/authRoutes.js'), catalog=source('routes/catalogMediaRoutes.js');
  assert.ok(app.indexOf('mountApiHealth')<app.indexOf("app.use('/api', globalLimiter)"));
  assert.match(auth,/router\.post\('\/login', loginLimiter,/);assert.match(auth,/router\.post\('\/mfa\/verify', mfaLimiter,/);
  assert.match(auth,/router\.patch\('\/change-password', reauthLimiter,/);
  assert.match(catalog,/restrictTo\('owner','super-admin'\),\s*require\(.*?\)\.boundCatalogUpload,\s*catalogMediaLimiter,\s*catalogDailyLimiter,\s*express\.raw/);
  assert.doesNotMatch(source('middlewares/rateLimiters.js'),/\brateLimit\s*\(/);
  assert.doesNotMatch(catalog,/\brateLimit\s*\(/);
});
test('catalog daily budget shared across replicas, leaves minute headers intact on allowed requests',async()=>{
  const h=harness(), a=h.middleware(), b=h.middleware();
  for(let i=0;i<100;i++){const r=await invoke((i%2?a:b).catalogDailyLimiter);assert.equal(r.error,undefined);assert.equal(r.res.headers['RateLimit-Policy'],undefined);}
  const denied=await invoke(b.catalogDailyLimiter);assert.equal(denied.error.statusCode,429);assert.equal(denied.res.headers['RateLimit-Policy'],'100;w=86400');
  assert.equal((await invoke(b.catalogDailyLimiter,request('192.0.2.1','staff-2'))).error,undefined);
  h.advance(86400000);assert.equal((await invoke(a.catalogDailyLimiter)).error,undefined);
});
