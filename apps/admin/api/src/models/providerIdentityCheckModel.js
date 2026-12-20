'use strict';
const mongoose=require('mongoose');
// A private sidecar: never serialized as part of the public profile or application.
const schema=new mongoose.Schema({
 applicationId:{type:mongoose.Schema.Types.ObjectId,required:true}, providerId:{type:mongoose.Schema.Types.ObjectId,required:true}, userId:{type:mongoose.Schema.Types.ObjectId,required:true}, submittedAt:{type:Date,required:true},
 status:{type:String,enum:['pending'],default:'pending'}, state:{type:String,enum:['open','completed','cancelled'],required:true},
 captureId:String,secretHash:String,issuedAt:Date,expiresAt:Date,documentId:mongoose.Schema.Types.ObjectId,
 evidenceVersion:{type:Number,default:2},idDocumentId:mongoose.Schema.Types.ObjectId,idBackDocumentId:mongoose.Schema.Types.ObjectId,idDocumentKey:String,idBackDocumentKey:String,idDocumentSha256:String,idBackDocumentSha256:String,selfieKey:String,selfieSha256:String,
 // Private reconciliation references only. Never expose to public or review DTOs.
 supersededSelfies:{type:[new mongoose.Schema({key:String,sha256:String,supersededAt:Date},{_id:false})],default:undefined},
 identitySnapshot:{fullName:String},
 ai:{type:new mongoose.Schema({state:String,consentVersion:String,consentAt:Date,attempts:Number,nextAttemptAt:Date,lease:String,leaseUntil:Date,finishedAt:Date,result:{version:String,recommendation:String,checks:mongoose.Schema.Types.Mixed}},{_id:false}),default:undefined}
},{timestamps:true});
schema.index({applicationId:1,submittedAt:1},{unique:true});
schema.index({status:1,'ai.state':1,'ai.nextAttemptAt':1},{partialFilterExpression:{'ai.state':{$exists:true}}});
schema.index({status:1,'ai.state':1,'ai.leaseUntil':1},{partialFilterExpression:{'ai.state':{$exists:true}}});
module.exports=mongoose.model('ProviderIdentityCheck',schema,'provideridentitychecks');
