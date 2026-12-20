'use strict';
// Explicit opt-in. Only disposable loopback MongoDB, never reads app .env or a cloud URI.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { createRequire } = require('node:module');
const { once } = require('node:events');
const fs = require('node:fs'), path = require('node:path');
const api = path.resolve(__dirname, '../../apps/admin/api');
test('real Mongo counter, two independent connections and two Express listeners', {
  skip: process.env.TABIBI_LOCAL_ADMIN_RATE_TEST !== '1', timeout: 60000,
}, async () => {
  assert.notEqual(process.env.NODE_ENV, 'production');
  for (const dir of [api, path.resolve(api,'../../..')]) for (const name of ['.env','.env.local','.env.production','.env.test','.env.development','.env.production.local','.env.test.local','.env.development.local']) {
    assert.ok(!fs.existsSync(path.join(dir,name)), 'Use a clean test copy without real .env files');
  }
  const port = process.env.TABIBI_TEST_MONGO_PORT, repl = process.env.TABIBI_TEST_REPLICA_SET || 'rs0';
  assert.match(port || '', /^[0-9]{1,5}$/); assert.ok(+port > 0 && +port <= 65535); assert.match(repl, /^[A-Za-z0-9_-]{1,40}$/);
  const req = createRequire(path.join(api,'package.json')), { mongo: { MongoClient } } = req('mongoose'), express = req('express');
  const { createStore, COLLECTION } = req('./src/middlewares/distributedRateStore');
  const { createLimiter } = req('./src/middlewares/rateLimiters');
  const dbName = 'tabibi_admin_rate_test_' + randomUUID().replaceAll('-','');
  const uri = `mongodb://127.0.0.1:${port}/?replicaSet=${repl}&directConnection=true`;
  const clients = [1,2].map(() => new MongoClient(uri, { serverSelectionTimeoutMS: 5000 }));
  const listeners = [];
  try {
    await Promise.all(clients.map(client => client.connect()));
    const dbs = clients.map(client => client.db(dbName));
    const hello = await dbs[0].admin().command({hello:1}); assert.equal(hello.setName,repl); assert.equal(hello.isWritablePrimary,true);
    assert.equal((await dbs[0].listCollections().toArray()).length,0);
    await dbs[0].collection(COLLECTION).createIndex({expiresAt:1},{expireAfterSeconds:0});
    const secret = randomUUID() + randomUUID();
    const stores = dbs.map(db => createStore({connection:{readyState:1,db},secret:()=>secret}));
    for (const store of stores) {
      const app = express(); app.set('trust proxy',false);
      app.get('/probe', createLimiter({scope:'fixture',windowMs:60000,limit:5},store), (_req,res)=>res.sendStatus(200));
      app.use((error,_req,res,_next)=>res.status(error.statusCode||500).json({code:error.code}));
      const server = app.listen(0,'127.0.0.1'); listeners.push(server); await once(server,'listening');
    }
    const responses = await Promise.all(Array.from({length:12},async(_,i)=>{
      const res=await fetch(`http://127.0.0.1:${listeners[i%2].address().port}/probe`,{signal:AbortSignal.timeout(10000)});
      await res.arrayBuffer(); return res.status;
    }));
    assert.equal(responses.filter(n=>n===200).length,5); assert.equal(responses.filter(n=>n===429).length,7);
    const old=await stores[0].increment('expiry-fixture','test',1000);
    await new Promise(resolve=>setTimeout(resolve,1100));
    const fresh=await stores[1].increment('expiry-fixture','test',1000);
    assert.equal(fresh.count,1); assert.notEqual(old.generation,fresh.generation);
    await stores[0].refund(old);
    assert.equal((await dbs[0].collection(COLLECTION).findOne({_id:fresh.id})).count,1);
    // No explicit deletes: only synthetic rows expire automatically in this isolated database.
  } finally {
    await Promise.allSettled(listeners.map(server=>new Promise(resolve=>server.close(resolve))));
    await Promise.allSettled(clients.map(client=>client.close()));
  }
});
