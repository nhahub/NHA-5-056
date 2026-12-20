'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const client = require('../../apps/client/api/src/config/operationalHealth');
const admin = require('../../apps/admin/api/src/config/operationalHealth');
const { run, checkTarget } = require('./check-operational-health.cjs');
const delay = ms => new Promise(resolve => setTimeout(resolve,ms));
for (const [name, mod] of [['client',client],['admin',admin]]) {
  test(`${name}: Mongo readiness requires a real successful ping`, async () => {
    let count=0;
    const c={readyState:0,db:{command:async(command)=>{count++;assert.deepEqual(command,{ping:1});return {ok:1};}}};
    assert.equal(await mod.mongoReady(c),false); assert.equal(count,0);
    c.readyState=1; assert.equal(await mod.mongoReady(c),true);assert.equal(count,1);
    c.db.command=async()=>({ok:0});assert.equal(await mod.mongoReady(c),false);
  });
  test(`${name}: mounted API liveness and readiness separate; no secret leakage`, async () => {
    const routes={};const app={get:(path,handler)=>{routes[path]=handler;}};
    mod.mountApiHealth(app,{readyState:1,db:{command:async()=>{throw Error('secret-connection-string');}}});
    const request=async path=>{const result={};const res={set(k,v){result[k]=v;return this;},status(n){result.code=n;return this;},json(body){result.body=body;return this;}};await routes[path]({},res);return result;};
    assert.equal((await request('/health/live')).code,200);
    const ready=await request('/health/ready');assert.equal(ready.code,503);assert.equal(ready['Cache-Control'],'no-store');assert.deepEqual(ready.body,{status:'not_ready',checks:{database:'unavailable'}});assert.ok(!JSON.stringify(ready).includes('secret'));
  });
  test(`${name}: concurrent checks coalesce and successful result caches`,async()=>{
    let count=0,t=0;
    const ready=mod.createReadiness({db:async()=>{count++;await delay(5);return true;}},{now:()=>t,cacheMs:10});
    const results=await Promise.all(Array.from({length:30},()=>ready()));assert.equal(count,1);assert.ok(results.every(r=>r.status==='ready'));
    await ready();assert.equal(count,1);t=11;await ready();assert.equal(count,2);
  });
  test(`${name}: hung check fails closed without accumulating probes and recovers`,async()=>{
    let release,count=0,t=0;
    const ready=mod.createReadiness({db:()=>{count++;return count===1?new Promise(resolve=>{release=resolve;}):true;}},{timeoutMs:10,cacheMs:1,now:()=>t});
    assert.equal((await ready()).status,'not_ready');t+=2;assert.equal((await ready()).status,'not_ready');assert.equal(count,1);release(true);await delay(1);t+=2;assert.equal((await ready()).status,'ready');assert.equal(count,2);
  });
}
test('cycle monitor requires initial success, detects failure and staleness, recovers then stops',()=>{
  let t=0;const monitor=client.cycleMonitor({staleMs:100,now:()=>t});assert.equal(monitor.ready(),false);monitor.success();assert.equal(monitor.ready(),true);monitor.failure();assert.equal(monitor.ready(),false);monitor.success();t=101;assert.equal(monitor.ready(),false);monitor.success();assert.equal(monitor.ready(),true);monitor.stop();monitor.success();assert.equal(monitor.ready(),false);
});
test('worker queue readiness checks running, paused, closing, Redis connection and ping',async()=>{
  const redis={status:'ready',ping:async()=> 'PONG'};const worker={isRunning:()=>true,isPaused:()=>false,client:Promise.resolve(redis)};
  assert.equal(await client.workerReady(worker),true);worker.isPaused=()=>true;assert.equal(await client.workerReady(worker),false);worker.isPaused=()=>false;worker.isRunning=()=>false;assert.equal(await client.workerReady(worker),false);worker.isRunning=()=>true;worker.closing=true;assert.equal(await client.workerReady(worker),false);worker.closing=false;redis.status='reconnecting';assert.equal(await client.workerReady(worker),false);redis.status='ready';redis.ping=async()=> 'NO';assert.equal(await client.workerReady(worker),false);
});
test('health listener is opt-in, defaults to loopback and validates config',()=>{
  assert.equal(client.workerHealthConfig(),null);assert.deepEqual(client.workerHealthConfig('5102'),{port:5102,host:'127.0.0.1'});for(const port of ['0','65536','bad','-1'])assert.throws(()=>client.workerHealthConfig(port));assert.throws(()=>client.workerHealthConfig('5102','example.com'));
});
test('actual loopback HTTP: liveness, readiness failure/recovery, method and path guard',async t=>{
  let ok=false;const server=client.workerHealthServer({queue:()=>ok},{cacheMs:0});server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>client.closeWorkerHealth(server));
  const base=`http://127.0.0.1:${server.address().port}`;
  const live=await fetch(base+'/health/live');assert.equal(live.status,200);assert.equal((await live.json()).status,'alive');
  const down=await fetch(base+'/health/ready');assert.equal(down.status,503);assert.equal(down.headers.get('cache-control'),'no-store');assert.deepEqual(await down.json(),{status:'not_ready',checks:{queue:'unavailable'}});
  ok=true;const up=await fetch(base+'/health/ready');assert.equal(up.status,200);assert.deepEqual(await up.json(),{status:'ready',checks:{queue:'ok'}});
  const bad=await fetch(base+'/health/ready',{method:'POST'});assert.equal(bad.status,405);await bad.text();const missing=await fetch(base+'/unknown');assert.equal(missing.status,404);await missing.text();
  assert.equal(await checkTarget(base+'/health/ready','ready'),'ready');
});
test('unified health only checks selected services, reports omitted and AI process-only',async()=>{
  const fake=async url=>new Response(JSON.stringify(url.pathname==='/health'?{status:'alive'}:{status:'ready',checks:{database:'ok'}}));
  const result=await run(['--community','--verification-ai'],{}, {fetcher:fake});assert.equal(result.clientApi,'ready');assert.equal(result.adminApi,'ready');assert.equal(result.communityWorker,'ready');assert.equal(result.verificationWorker,'ready');assert.equal(result.aiProcess,'process_alive');assert.equal(result.clientWeb,'not_checked');
  assert.equal((await run([],{}, {fetcher:fake})).communityWorker,'not_checked');
});
test('unified health rejects invalid, failing, oversized and misleading responses',async()=>{
  const url='http://127.0.0.1:5000/health/ready';
  for(const response of [()=>new Response('bad'),()=>new Response('{"status":"ready","checks":{"db":"unavailable"}}'),()=>new Response('{"status":"ready"}'),()=>new Response('{"status":"ready","checks":["ok"]}'),()=>new Response('x'.repeat(9000)),()=>new Response('error',{status:503})])assert.equal(await checkTarget(url,'ready',{fetcher:async()=>response()}),'unavailable');
  assert.equal(await checkTarget('http://user:secret@localhost/','ready'),'unavailable');assert.equal(await checkTarget('file:///etc/passwd','ready'),'unavailable');assert.equal(await checkTarget(url,'ready',{fetcher:async()=>{throw Error('secret');}}),'unavailable');await assert.rejects(run(['--wrong']));
});
