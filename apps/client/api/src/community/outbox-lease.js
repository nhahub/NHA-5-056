'use strict';
const {randomUUID}=require('node:crypto');
const LEASE_MS=5*60*1000;
const majority={writeConcern:{w:'majority'}};
// Atomic claim on the durable work row. Mongo's clock, rather than the
// worker's clock, determines when an abandoned lease can be reclaimed.
async function claim(Outbox){
 const lease=randomUUID();
 return Outbox.findOneAndUpdate({doneAt:null,$expr:{$lte:['$nextAttempt','$$NOW']},$or:[{leaseUntil:null},{$expr:{$lte:['$leaseUntil','$$NOW']}}]},
  [{$set:{lease,leaseUntil:{$add:['$$NOW',LEASE_MS]},updatedAt:'$$NOW'}}],
  {sort:{nextAttempt:1,_id:1},returnDocument:'after',includeResultMetadata:false,...majority});
}
const guard=row=>({_id:row._id,doneAt:null,lease:row.lease,$expr:{$gt:['$leaseUntil','$$NOW']}});
async function finish(Outbox,row){
 return Outbox.updateOne(guard(row),[{$set:{doneAt:'$$NOW',updatedAt:'$$NOW'}},{$unset:['lease','leaseUntil']}],majority);
}
async function retry(Outbox,row){
 const delay=Math.min(3600000,2000*2**Math.min(row.attempts||0,10));
 return Outbox.updateOne(guard(row),[{$set:{attempts:{$add:[{$ifNull:['$attempts',0]},1]},nextAttempt:{$add:['$$NOW',delay]},updatedAt:'$$NOW'}},{$unset:['lease','leaseUntil']}],majority);
}
// Delivery remains at-least-once: a crash after external delivery but before
// finish can repeat it. Callers must retain idempotent event keys/cleanup.
async function drain(Outbox,deliver,{limit=30,running=()=>true}={}){
 const counts={claimed:0,done:0,retried:0,lost:0};
 while(counts.claimed<limit&&running()){
  const row=await claim(Outbox);if(!row)break;counts.claimed++;
  try{await deliver(row);}catch{
   const result=await retry(Outbox,row);counts[result.modifiedCount?'retried':'lost']++;continue;
  }
  const result=await finish(Outbox,row);counts[result.modifiedCount?'done':'lost']++;
 }
 return counts;
}
module.exports={claim,finish,retry,drain,LEASE_MS};
