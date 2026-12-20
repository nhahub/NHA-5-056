// Opt-in, MUTATING smoke test. Run ONLY on an explicitly isolated disposable development database/bucket.
// Use two distinct patient accounts, an assigned provider, an owner or feedback-enabled staff token,
// a staff token without feedback permission, and a fresh completed booking without an existing rating.
const {test}=require('node:test');const assert=require('node:assert/strict');
const keys=['FEEDBACK_CLIENT_URL','FEEDBACK_ADMIN_URL','FEEDBACK_PATIENT_COOKIE','FEEDBACK_PROVIDER_COOKIE','FEEDBACK_OUTSIDER_COOKIE','FEEDBACK_ADMIN_TOKEN','FEEDBACK_DENIED_ADMIN_TOKEN','FEEDBACK_BOOKING_ID','FEEDBACK_PROVIDER_ID'];
const ready=process.env.FEEDBACK_DISPOSABLE_TEST==='yes'&&keys.every(k=>Boolean(process.env[k]));
function base(name){const u=new URL(process.env[name]);assert.ok(['localhost','127.0.0.1','[::1]'].includes(u.hostname),'Use only a local development API');return u.href.replace(/\/$/,'');}
function form(fields,file){const f=new FormData();for(const [k,v] of Object.entries(fields))f.append(k,v);if(file)f.append('file',file,'test-evidence.pdf');return f;}
test('actual Client and Admin APIs: completed booking rating, moderation, reports, replies and privacy',{skip:!ready},async()=>{
 const client=base('FEEDBACK_CLIENT_URL'),admin=base('FEEDBACK_ADMIN_URL');const booking=process.env.FEEDBACK_BOOKING_ID,provider=process.env.FEEDBACK_PROVIDER_ID;
 const headers={patient:{cookie:process.env.FEEDBACK_PATIENT_COOKIE},provider:{cookie:process.env.FEEDBACK_PROVIDER_COOKIE},outsider:{cookie:process.env.FEEDBACK_OUTSIDER_COOKIE},admin:{authorization:`Bearer ${process.env.FEEDBACK_ADMIN_TOKEN}`},denied:{authorization:`Bearer ${process.env.FEEDBACK_DENIED_ADMIN_TOKEN}`}};
 async function req(role,path,{method='GET',body,status=200}={}){const h={...headers[role]};if(body&&!(body instanceof FormData))h['content-type']='application/json';const res=await fetch(`${['admin','denied'].includes(role)?admin:client}${path}`,{method,headers:h,body:body instanceof FormData?body:body?JSON.stringify(body):undefined});assert.equal(res.status,status,`${method} ${path} returned unexpected status`);return res.json();}
 await req('outsider',`/bookings/${booking}/rating`,{method:'POST',body:{stars:5},status:404});
 const review=await req('patient',`/bookings/${booking}/rating`,{method:'POST',body:{stars:5,comment:'Isolated test review'},status:201});const rid=review.data._id;
 await req('patient',`/bookings/${booking}/rating`,{method:'POST',body:{stars:4},status:409});
 const before=await req('patient',`/providers/${provider}/reviews?limit=50`);assert.ok(before.data.reviews.some(x=>x.id===rid));
 await req('denied',`/feedback/reviews/${rid}`,{status:403});
 await req('admin',`/feedback/reviews/${rid}`,{method:'PATCH',body:{visibility:'hidden',reason:'Isolated moderation test'}});
 const hidden=await req('patient',`/providers/${provider}/reviews?limit=50`);assert.ok(!hidden.data.reviews.some(x=>x.id===rid));assert.equal(hidden.data.ratingCount,before.data.ratingCount-1);
 await req('admin',`/feedback/reviews/${rid}`,{method:'PATCH',body:{visibility:'published',reason:'Isolated republish test'}});
 for(const role of ['patient','provider']){const other=role==='patient'?'provider':'patient';const submitted=await req(role,'/feedback/reports',{method:'POST',body:form({bookingId:booking,category:'other',description:'Isolated feedback integration test'}),status:201});const cid=submitted.data.id;
  await req('outsider',`/feedback/reports/${cid}`,{status:404});await req(other,`/feedback/reports/${cid}`,{status:404});
  await req('admin',`/feedback/reports/${cid}`,{method:'PATCH',body:{action:'status',status:'under_review',text:'Start test review'}});
  await req('admin',`/feedback/reports/${cid}`,{method:'PATCH',body:{action:'note',text:'Private test internal note'}});
  await req('admin',`/feedback/reports/${cid}`,{method:'PATCH',body:{action:'request_information',audience:'reporter',text:'Provide test information'}});
  const detail=await req(role,`/feedback/reports/${cid}`);assert.equal(detail.data.canReply,true);assert.ok(!JSON.stringify(detail).includes('Private test internal note'));
  await req(role,`/feedback/reports/${cid}/replies`,{method:'POST',body:form({text:'Isolated reply'})});
  await req('admin',`/feedback/reports/${cid}`,{method:'PATCH',body:{action:'status',status:'resolved',text:'Resolved in test'}});
  const after=await req(role,`/feedback/reports/${cid}`);assert.equal(after.data.status,'resolved');assert.equal(after.data.canReply,false);
 }
});
