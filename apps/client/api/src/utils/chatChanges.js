// Native authenticated HTTP long polling: no extra server/dependency, no browser-held token.
// Local mutations wake participants immediately. Bounded periodic checks cover other instances/Admin writes.
const waiters=new Map();
const active=new Map();
let totalActive=0;
const MAX_PER_KEY=2, MAX_TOTAL=1000;
function signalChange(participants=[]){for(const id of new Set(participants.map(String)))for(const wake of [...(waiters.get(id)||[])])wake();}
function wait(ms,signal,key){return new Promise(resolve=>{let timer;const group=waiters.get(key)||new Set();waiters.set(key,group);const done=()=>{clearTimeout(timer);group.delete(done);if(!group.size&&waiters.get(key)===group)waiters.delete(key);signal?.removeEventListener('abort',done);resolve();};group.add(done);signal?.addEventListener('abort',done,{once:true});timer=setTimeout(done,ms);if(signal?.aborted)done();});}
async function waitForChange(revision,since,signal,{key='',timeout=15000,interval=2000,now=Date.now}={}){
  const count=active.get(key)||0;
  if(count>=MAX_PER_KEY||totalActive>=MAX_TOTAL)throw Object.assign(new Error('Too many active change requests'),{statusCode:429,code:'RATE_LIMITED',retryAfter:2});
  active.set(key,count+1);totalActive++;
  try{
    const end=now()+timeout;let value=await revision();
    while(since===value&&!signal?.aborted&&now()<end){await wait(Math.min(interval,Math.max(0,end-now())),signal,key);if(signal?.aborted)break;value=await revision();}
    return {revision:value,changed:since!==value};
  }finally{const remaining=(active.get(key)||1)-1;if(remaining)active.set(key,remaining);else active.delete(key);totalActive--;}

}
module.exports={waitForChange,signalChange};
