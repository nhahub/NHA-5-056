'use strict';
const mongoose=require('mongoose');
const Shared=require('../models/providerDocumentModel');
const Check=require('../models/providerIdentityCheckModel');
const policy=require('./providerIdentityPolicy');
const {publicAiReview}=require('./patientAiReview');
const r2=require('./r2.service');
async function loadCurrent(application,profile){
 if(process.env.PROVIDER_IDENTITY_AI_REVIEW_ENABLED!=='true'||!application.submittedAt||!profile?._id||!policy.OPEN.includes(application.status))return null;
 const row=await Check.findOne({applicationId:application._id,submittedAt:application.submittedAt,state:'completed'}).lean();
 if(!row)return null;
 const userId=profile.userId?._id||profile.userId;
 const ids=[row.idDocumentId,row.idBackDocumentId];
 const [docs,shared]=await Promise.all([mongoose.connection.collection('User_Documents').find({userId:row.userId,isActiveVersion:true,serviceCatalogId:null,serviceAccessId:null,documentType:{$in:['national_id_front','national_id_back']}}).limit(3).toArray(),Shared.find({_id:mongoose.trusted({$in:ids})}).lean()]);
 if(!policy.current(row,application,{_id:profile._id,userId,isApproved:profile.isApproved,fullName:profile.fullName},docs,shared))return {stale:true};
 return {row};
}
const validSelfie=row=>typeof row.selfieKey==='string'&&row.selfieKey.startsWith(`documents/providers/${row.userId}/identity_selfie/`)&&/^[a-f0-9]{64}$/.test(row.selfieSha256||'');
async function providerIdentityReview(application,profile){
 const loaded=await loadCurrent(application,profile);if(!loaded)return null;if(loaded.stale)return {state:'stale'};const {row}=loaded;
 const review=publicAiReview(row)||{state:'unavailable'};
 // DOB is not a canonical provider profile field, and the checks never approve a provider.
 if(review.checks){review.checks.birth_match='not_checked';review.recommendation='manual_review';}
 return {...review,selfieAvailable:validSelfie(row)};
}
async function selfieForReview(application,profile){
 const loaded=await loadCurrent(application,profile);
 if(!loaded?.row||!validSelfie(loaded.row))return null;
 return r2.createDownloadUrl({key:loaded.row.selfieKey,contentType:'image/jpeg',expiresIn:60});
}
module.exports={providerIdentityReview,selfieForReview};
