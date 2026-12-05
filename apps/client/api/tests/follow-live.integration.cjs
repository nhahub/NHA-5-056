// Run ONLY against an isolated loopback development API/database and dedicated fixtures.
// This test writes and removes only its two own test relationships. It never logs credentials.
const assert = require('node:assert/strict');
const {test} = require('node:test');
const env=process.env;
const base=env.TABIBI_TEST_API_URL;
const providerId=env.TABIBI_TEST_FOLLOW_PROVIDER_ID;
const a=env.TABIBI_TEST_PATIENT_A_TOKEN,b=env.TABIBI_TEST_PATIENT_B_TOKEN,p=env.TABIBI_TEST_PROVIDER_TOKEN;
if(env.TABIBI_TEST_ISOLATED_DATABASE!=='yes' || !base || !a || !b || !p || !/^[a-f0-9]{24}$/i.test(providerId||'')) {
  console.error('BLOCKED: configure an isolated development API, three dedicated access tokens and an eligible fixture provider ID.'); process.exit(2);
}
const url=new URL(base);
if(!['127.0.0.1','localhost','[::1]'].includes(url.hostname)||!['http:','https:'].includes(url.protocol)||url.pathname.replace(/\/$/,'')!=='/api'||url.username||url.password||url.search||url.hash){console.error('BLOCKED: only a loopback Client API ending in /api is accepted.');process.exit(2);}
const root=base.replace(/\/$/,'');
async function request(path,token,method='GET'){
 const res=await fetch(root+path,{method,headers:{accept:'application/json',...(token?{Authorization:`Bearer ${token}`}:{})},signal:AbortSignal.timeout(8000),redirect:'error'});
 let json;try{json=await res.json();}catch{throw Error(`Non-JSON response (${res.status})`)}
 return {status:res.status,json};
}
const target=`/patient/following/${providerId}`;
async function state(token){const r=await request(`/patient/following/status?ids=${providerId}`,token);assert.equal(r.status,200);return r.json.data.states[0];}
test('real Client API: auth, persistent follow, concurrency, counts, private listing and cleanup',async()=>{
 assert.equal((await request(target,null,'PUT')).status,401);
 assert.equal((await request(target,p,'PUT')).status,403);
 assert.equal((await request('/patient/following',p)).status,403);
 assert.equal((await request('/patient/following/not-an-id',a,'PUT')).status,400);
 const publicProfile=await request(`/providers/${providerId}`);assert.equal(publicProfile.status,200);assert.equal(publicProfile.json.data.provider.isAvailable,true);
 const oldA=await state(a),oldB=await state(b);assert.equal(oldA.isFollowing,false,'Fixture A must not already follow');assert.equal(oldB.isFollowing,false,'Fixture B must not already follow');assert.equal(oldA.followerCount,oldB.followerCount);
 try{
  const results=await Promise.all(Array.from({length:8},()=>request(target,a,'PUT')));assert.ok(results.every(r=>r.status===200));
  assert.equal((await state(a)).followerCount,oldA.followerCount+1);assert.equal((await state(b)).isFollowing,false);
  assert.equal((await request(target,b,'PUT')).status,200);assert.equal((await state(a)).followerCount,oldA.followerCount+2);
  const list=await request('/patient/following?page=1&limit=50',a);assert.equal(list.status,200);assert.ok(list.json.data.providers.some(item=>item.id===providerId));
  const profile=await request(`/providers/${providerId}`);assert.equal(profile.json.data.provider.followerCount,oldA.followerCount+2);
  assert.equal((await request(target,a,'DELETE')).status,200);assert.equal((await request(target,a,'DELETE')).status,200);assert.equal((await state(a)).isFollowing,false);assert.equal((await state(b)).isFollowing,true);assert.equal((await state(b)).followerCount,oldA.followerCount+1);
 }finally{await Promise.all([request(target,a,'DELETE'),request(target,b,'DELETE')]);}
 assert.equal((await state(a)).followerCount,oldA.followerCount);
});
