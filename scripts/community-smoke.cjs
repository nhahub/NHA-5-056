'use strict';
// Opt-in end-to-end contract check against disposable LOCAL staging accounts only.
// Never run against the real medical database. No credentials are printed or written.
const assert=require('node:assert/strict');
if(process.env.COMMUNITY_TEST_ALLOW_MUTATIONS!=='DISPOSABLE_LOCAL_FIXTURE')throw Error('Set COMMUNITY_TEST_ALLOW_MUTATIONS=DISPOSABLE_LOCAL_FIXTURE only for isolated test databases');
const keys=['COMMUNITY_TEST_PROVIDER_TOKEN','COMMUNITY_TEST_PENDING_TOKEN','COMMUNITY_TEST_PATIENT_TOKEN','COMMUNITY_TEST_ADMIN_TOKEN'];for(const key of keys)if(!process.env[key])throw Error('Missing '+key);
const client='http://127.0.0.1:5000/api/community',admin='http://127.0.0.1:5001/api/v1/community';
const token=Object.fromEntries(['provider','pending','patient','admin'].map((x,i)=>[x,process.env[keys[i]]]));
async function request(base,path,{who,method='GET',body,status=200}={}){const res=await fetch(base+path,{method,headers:{...(who?{Authorization:`Bearer ${token[who]}`}:{}) ,...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(15000)});assert.equal(res.status,status,`${method} ${path}`);return (await res.json()).data;}
(async()=>{let id;try{
 const payload={title:'Fixture educational community post',content:'General educational content for a disposable integration test.',language:'en',category:'general'};
 await request(client,'/posts');await request(client,'/posts',{method:'POST',body:payload,status:401});
 for(const who of ['pending','patient'])await request(client,'/posts',{who,method:'POST',body:payload,status:403});
 const profile=await request(client,'/me',{who:'provider'});assert.equal(profile.canPublish,true);
 id=(await request(client,'/posts',{who:'provider',method:'POST',body:payload,status:201})).id;
 assert.equal((await request(client,`/posts/${id}`)).title,payload.title);
 await request(client,`/posts/${id}/like`,{who:'patient',method:'PUT',body:{active:true}});
 await request(client,`/posts/${id}/like`,{who:'patient',method:'PUT',body:{active:true}});
 assert.equal((await request(client,`/posts/${id}`)).likeCount,1);
 await request(client,`/posts/${id}/save`,{who:'patient',method:'PUT',body:{active:true}});
 assert.ok((await request(client,'/saved',{who:'patient'})).items.some(p=>p.id===id));
 assert.ok(!(await request(client,'/saved',{who:'pending'})).items.some(p=>p.id===id));
 const c=await request(client,`/posts/${id}/comments`,{who:'pending',method:'POST',body:{content:'Fixture comment'},status:201});
 await request(client,`/comments/${c.id}`,{who:'patient',method:'DELETE',status:404});
 await request(client,`/posts/${id}/comments`,{who:'patient',method:'POST',body:{content:'Fixture reply',parentId:c.id},status:201});
 await request(client,`/posts/${id}/report`,{who:'patient',method:'POST',body:{reason:'other',details:'Fixture report'}});
 assert.ok((await request(admin,`/posts/${id}`,{who:'admin'})).reports.length>0);
 assert.equal((await request(client,`/posts/${id}`)).title,payload.title,'report does not hide post');
 await request(admin,`/posts/${id}`,{who:'admin',method:'DELETE'});
 await request(client,`/posts/${id}`,{status:404});
 assert.ok(!(await request(client,'/saved',{who:'patient'})).items.some(p=>p.id===id));
 assert.ok(!(await request(client,'/posts')).items.some(p=>p.id===id));
 console.log('PASS: live fixture permissions, idempotent likes, private saves, replies, report, admin deletion.');
 }finally{if(id)try{await request(admin,`/posts/${id}`,{who:'admin',method:'DELETE'});}catch{/* already removed, or inspect fixture DB */}}})().catch(e=>{console.error(e.message);process.exitCode=1;});
