const mongoose=require('mongoose');
// Separate simulated settlement journal: legacy ledgerentries records prepaid commission credit, not earnings.
const schema=new mongoose.Schema({
 bookingId:{type:mongoose.Schema.Types.ObjectId,index:true},
 patientUserId:{type:mongoose.Schema.Types.ObjectId,index:true},
 providerUserId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
 providerId:{type:mongoose.Schema.Types.ObjectId,required:true,index:true},
 offerId:mongoose.Schema.Types.ObjectId,
 kind:{type:String,enum:['payment','settlement','refund','withdrawal'],required:true},
 result:{type:String,enum:['success','declined','insufficient_funds','expired_card'],required:true},
 key:{type:String,required:true,unique:true},
 originalPaymentId:mongoose.Schema.Types.ObjectId,
 amount:{type:Number,required:true,validate:Number.isSafeInteger},
 commission:{type:Number,required:true,validate:Number.isSafeInteger},
 net:{type:Number,required:true,validate:Number.isSafeInteger},
 rate:Number,
 reason:String,
 payoutMethod:String,
 currency:{type:String,default:'EGP'},
 simulation:{type:Boolean,default:true,immutable:true}
},{timestamps:true,strict:'throw'});
schema.index({bookingId:1,kind:1,result:1});
schema.index({bookingId:1,kind:1},{unique:true,partialFilterExpression:{result:'success',bookingId:{$type:'objectId'}}});
for(const op of ['updateOne','updateMany','findOneAndUpdate','deleteOne','deleteMany','findOneAndDelete','replaceOne','findOneAndReplace']) schema.pre(op,function(){throw Error('Simulation journal is append-only');});
schema.pre('save',function(){if(!this.isNew)throw Error('Simulation journal is append-only');});
module.exports=mongoose.model('SimulationTransaction',schema,'simulationtransactions');
