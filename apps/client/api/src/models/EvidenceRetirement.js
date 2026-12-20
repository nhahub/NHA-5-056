const mongoose=require('mongoose');
// Private reconciliation ledger; never returned by document endpoints. No TTL or deletion worker.
const schema=new mongoose.Schema({
  _id:{type:mongoose.Schema.Types.ObjectId,required:true},
  role:{type:String,enum:['patient','provider'],required:true},
  storageProvider:{type:String,enum:['r2','local'],required:true},
  storageKey:{type:String,required:true},
  retiredAt:{type:Date,required:true},
},{versionKey:false,collection:'evidenceretirements'});
schema.index({retiredAt:1,_id:1});
module.exports=mongoose.model('EvidenceRetirement',schema);
