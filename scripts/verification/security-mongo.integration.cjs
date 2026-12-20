'use strict';
// Opt-in only; synthetic records in a unique loopback replica-set database.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {randomUUID,createHash}=require('node:crypto');
const {createRequire}=require('node:module');
const path=require('node:path'),fs=require('node:fs');
const api=path.resolve(__dirname,'../../apps/client/api');
test('live reset concurrency and persistent authentication rate counter', {skip:process.env.TABIBI_LOCAL_SECURITY_TEST!=='1',timeout:120000},async()=>{
 assert.notEqual(process.env.NODE_ENV,'production');
 for(const name of ['.env','.env.local','.env.production','.env.test'])assert.ok(!fs.existsSync(path.join(api,name)),'Use clean test copy');
 const port=process.env.TABIBI_TEST_MONGO_PORT||'27017',repl=process.env.TABIBI_TEST_REPLICA_SET||'rs0';
 assert.match(port,/^[0-9]{1,5}$/);assert.ok(+port>0&&+port<=65535);assert.match(repl,/^[A-Za-z0-9_-]{1,40}$/);
 const dbName='tabibi_security_test_'+randomUUID().replaceAll('-','');
 const client=createRequire(path.join(api,'package.json')),m=client('mongoose');
 const User=client('./src/models/User'),OTP=client('./src/models/OTPCode'),Session=client('./src/models/RefreshToken'),Counter=client('./src/models/AuthRateCounter');
 const {resetPassword}=client('./src/services/auth.service'),tokens=client('./src/services/token.service'),{hit}=client('./src/middleware/authAttemptStore');
 let owned=false;
 try{
  await m.connect(`mongodb://127.0.0.1:${port}/?replicaSet=${repl}&directConnection=true`,{dbName,serverSelectionTimeoutMS:5000,autoIndex:false,autoCreate:false});
  const hello=await m.connection.db.admin().command({hello:1});assert.equal(hello.setName,repl);assert.equal(hello.isWritablePrimary,true);assert.equal((await m.connection.db.listCollections().toArray()).length,0);owned=true;
  for(const model of [User,OTP,Session,Counter]){await model.createCollection();await model.createIndexes();}
  const password=randomUUID()+'Aa1',nextPassword=randomUUID()+'Aa2';
  const user=await User.create({email:'fixture@example.invalid',password,role:'patient',emailVerified:true});
  const other=await User.create({email:'other@example.invalid',password,role:'provider',emailVerified:true});
  const a=await tokens.issueSession(user),b=await tokens.issueSession(other),resetToken=randomUUID().replaceAll('-','').repeat(2);
  await OTP.create({email:user.email,purpose:'password_reset',codeHash:'synthetic',expiresAt:new Date(Date.now()+300000),resetTokenHash:createHash('sha256').update(resetToken).digest('hex'),resetTokenExpiresAt:new Date(Date.now()+300000)});
  const attempts=await Promise.allSettled([1,2].map(()=>resetPassword({resetToken,newPassword:nextPassword})));assert.equal(attempts.filter(x=>x.status==='fulfilled').length,1);
  const updated=await User.findById(user._id).select('+password');assert.equal(updated.sessionVersion,1);assert.equal(await updated.comparePassword(nextPassword),true);assert.equal(await updated.comparePassword(password),false);
  await assert.rejects(tokens.rotateRefreshToken(a.refreshToken),{code:'SESSION_EXPIRED'});assert.ok(await tokens.rotateRefreshToken(b.refreshToken));
  const identity=randomUUID();const outcomes=await Promise.allSettled(Array.from({length:8},()=>hit('live-fixture','identity',identity,5)));assert.equal(outcomes.filter(x=>x.status==='fulfilled').length,5);assert.ok(outcomes.filter(x=>x.status==='rejected').every(x=>x.reason.statusCode===429));
 }finally{try{if(owned&&m.connection.readyState===1&&m.connection.name===dbName&&/^tabibi_security_test_[a-f0-9]{32}$/.test(dbName))await m.connection.dropDatabase();}finally{await m.disconnect();}}
});
