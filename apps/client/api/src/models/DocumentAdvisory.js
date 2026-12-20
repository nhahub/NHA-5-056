const mongoose=require('mongoose');
// TTL only removes advisory metadata, never underlying verification evidence.
const schema=new mongoose.Schema({
 _id:{type:mongoose.Schema.Types.ObjectId,ref:'UserDocument'},
 userId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
 serviceCatalogId:{type:mongoose.Schema.Types.ObjectId,default:null},
 serviceAccessId:{type:mongoose.Schema.Types.ObjectId,default:null},
 evidenceSha256:{type:String,required:true,match:/^[a-f0-9]{64}$/},
 ruleHash:{type:String,required:true},nameHash:{type:String,required:true},
 consentAt:{type:Date,required:true},expiresAt:{type:Date,required:true},
 state:{type:String,enum:['queued','processing','completed','unavailable','stale'],required:true},
 attempts:{type:Number,default:0},nextAttemptAt:Date,lease:String,leaseUntil:Date,finishedAt:Date,
 result:{version:String,quality:String,ocr:String,nameMatch:String,suggestedKey:String,classification:String,authenticity:String}
},{timestamps:true,collection:'documentadvisories'});
schema.index({state:1,nextAttemptAt:1});schema.index({state:1,leaseUntil:1});schema.index({expiresAt:1},{expireAfterSeconds:0});
module.exports=mongoose.model('DocumentAdvisory',schema);
