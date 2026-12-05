// Native authenticated HTTP long polling: no extra server/dependency, no browser-held token.
// Local mutations wake participants immediately. Bounded periodic checks cover other instances/Admin writes.
const waiters=new Map();
function signalChange(participants=[]){for(const id of new Set(participants.map(String)))for(const wake of [...(waiters.get(id)||[])])wake();}
function wait(ms,signal,key){return new Promise(resolve=>{let timer;const group=waiters.get(key)||new Set();waiters.set(key,group);const done=()=>{clearTimeout(timer);group.delete(done);if(!group.size&&waiters.get(key)===group)waiters.delete(key);signal?.removeEventListener('abort',done);resolve();};group.add(done);signal?.addEventListener('abort',done,{once:true});timer=setTimeout(done,ms);if(signal?.aborted)done();});}
async function waitForChange(revision,since,signal,{key='',timeout=15000,interval=2000,now=Date.now}={}){
  const end=now()+timeout;let value=await revision();
  while(since===value&&!signal?.aborted&&now()<end){await wait(Math.min(interval,Math.max(0,end-now())),signal,key);if(signal?.aborted)break;value=await revision();}
  return {revision:value,changed:since!==value};
}
module.exports={waitForChange,signalChange};
