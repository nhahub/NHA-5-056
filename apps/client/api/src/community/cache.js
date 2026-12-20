let client,rateClient;
const inFlight=new Map();
function redis(){if(!process.env.COMMUNITY_REDIS_URL)throw Error('Community Redis not configured');if(!client){const Redis=require('ioredis');client=new Redis(process.env.COMMUNITY_REDIS_URL,{lazyConnect:true,enableOfflineQueue:false,maxRetriesPerRequest:1,connectTimeout:1500,commandTimeout:1000});client.on('error',()=>{});client.connect().catch(()=>{});}return client;}
// Cache only candidate ordering, never content or authorization. Every read rechecks published status in MongoDB.
async function candidates(key,load){
 try{const r=redis();const gen=await r.get('tg:community:feed:gen')||'0';key=gen+':'+key;const raw=await r.get('tg:community:feed:'+key);if(raw)return JSON.parse(raw);}catch{}
 if(inFlight.has(key))return inFlight.get(key);
 const work=(async()=>{const result=await load();try{await redis().set('tg:community:feed:'+key,JSON.stringify(result),'EX',20+Math.floor(Math.random()*10));}catch{}return result;})();inFlight.set(key,work);try{return await work;}finally{inFlight.delete(key);}
}
function rateRedis(){
 const url=process.env.COMMUNITY_RATE_REDIS_URL||process.env.COMMUNITY_QUEUE_REDIS_URL;
 if(!url||!process.env.COMMUNITY_REDIS_URL)throw Error('Community rate Redis not configured');
 const a=new URL(url),b=new URL(process.env.COMMUNITY_REDIS_URL);
 if(a.hostname===b.hostname&&(a.port||'6379')===(b.port||'6379'))throw Error('Rate Redis must not share the cache instance');
 if(!rateClient){const Redis=require('ioredis');rateClient=new Redis(url,{lazyConnect:true,enableOfflineQueue:false,maxRetriesPerRequest:1,connectTimeout:1500,commandTimeout:1000});rateClient.on('error',()=>{});rateClient.connect().catch(()=>{});}
 return rateClient;
}
async function rate(req,kind,cap,seconds){const key=`tg:community:rate:${kind}:${req.userId||req.ip}`;try{const n=await rateRedis().eval("local n=redis.call('INCR',KEYS[1]); if redis.call('TTL',KEYS[1])<0 then redis.call('EXPIRE',KEYS[1],ARGV[1]) end; return n",1,key,seconds);if(!Number.isSafeInteger(n)||n<1)throw Error('Invalid rate counter');if(n>cap)throw Object.assign(new Error('Too many requests'),{statusCode:429});}catch(e){if(e.statusCode===429)throw e;throw Object.assign(new Error('Community write service temporarily unavailable'),{statusCode:503});}}

async function invalidateFeed(){try{await redis().set('tg:community:feed:gen',require('node:crypto').randomUUID());}catch{}}
// Cache only explicitly public display information for a short interval, never identity or publication rights.
async function authorSummaries(ids,load){if(!ids.length)return new Map();const out=new Map();let missing=ids;try{const r=redis();const hits=await r.mget(ids.map(id=>'tg:community:author:'+id));missing=[];for(let i=0;i<ids.length;i++){if(hits[i])out.set(ids[i],JSON.parse(hits[i]));else missing.push(ids[i]);}}catch{missing=ids;out.clear();}if(missing.length){const fresh=await load(missing);for(const id of missing){const value=fresh.get(id)||{name:'Community member',verified:false};out.set(id,value);}try{const pipeline=redis().pipeline();for(const id of missing)pipeline.set('tg:community:author:'+id,JSON.stringify(out.get(id)),'EX',20);await pipeline.exec();}catch{}}return out;}
module.exports={candidates,rate,redis,invalidateFeed,authorSummaries};
