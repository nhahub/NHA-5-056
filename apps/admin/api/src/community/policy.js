const idPattern=/^[a-f0-9]{24}$/i;
const fail=(statusCode,message)=>Object.assign(new Error(message),{statusCode,isOperational:true});
function id(value){if(typeof value!=='string'||!idPattern.test(value))throw fail(400,'Invalid identifier');return value.toLowerCase();}
function text(value,max,min=1){if(typeof value!=='string')throw fail(400,'Invalid text');const s=value.trim();if(s.length<min||s.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(s))throw fail(400,'Invalid text length or characters');return s;}
function publicText(value,max,min=1){const s=text(value,max,min);const normalized=s.replace(/[٠-٩]/g,x=>String(x.charCodeAt(0)-0x660)).replace(/[۰-۹]/g,x=>String(x.charCodeAt(0)-0x6f0));if(/[\w.+-]+@[\w.-]+\.[a-z]{2,}/i.test(normalized)||/(?:^|\D)(?:\+?20[ -]?)?0?1[0125](?:[ -]?\d){8}(?:\D|$)/.test(normalized)||/(?:^|\D)\d{14}(?:\D|$)/.test(normalized))throw fail(400,'Do not publish private contact or identity information');return s;}
function limit(value,max=20,fallback=12){if(value===undefined)return fallback;if(typeof value!=='string'||!/^\d+$/.test(value)||Number(value)<1||Number(value)>max)throw fail(400,'Invalid page size');return Number(value);}
function canPublish(user,profile){return Boolean(user?.isActive&&user.role==='provider'&&profile?.isApproved===true);}
function slug(title){return title.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'-').replace(/^-+|-+$/g,'').slice(0,70).replace(/-+$/,'')||'post';}
function cursor(value){if(value===undefined)return null;if(typeof value!=='string'||value.length>200)throw fail(400,'Invalid cursor');try{const v=JSON.parse(Buffer.from(value,'base64url').toString());if(!Array.isArray(v)||v.length!==2||!Number.isFinite(v[0]))throw Error();return [v[0],id(v[1])];}catch{throw fail(400,'Invalid cursor');}}
function encodeCursor(score,id){return Buffer.from(JSON.stringify([score,String(id)])).toString('base64url');}
const categories=[['general','General health','الصحة العامة'],['physiotherapy','Physiotherapy','العلاج الطبيعي'],['nursing','Nursing','التمريض'],['elderly-care','Elderly care','رعاية كبار السن'],['speech','Speech therapy','التخاطب'],['home-care','Home healthcare','الرعاية المنزلية'],['rehabilitation','Rehabilitation','التأهيل']];
const reasons=['misinformation','privacy','harassment','spam','other'];
module.exports={id,text,publicText,limit,canPublish,slug,cursor,encodeCursor,categories,reasons,fail};
