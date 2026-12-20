'use strict';
const User=require('../models/User');
const Profile=require('../models/ProviderProfile');
const Shared=require('../models/ProviderDocument');
const Application=require('../models/ProviderApplication');
const {UserDocument}=require('../models/UserDocument');
const p=require('./providerPolicy');
async function currentEvidence(row){
 const [app,profile,docs,user,shared]=await Promise.all([
  Application.findById(row.applicationId).lean(),Profile.findById(row.providerId).lean(),
  UserDocument.find({userId:row.userId,isActiveVersion:true,serviceCatalogId:null,serviceAccessId:null,documentType:{$in:['national_id_front','national_id_back']}}).limit(3).lean(), User.findOne({_id:row.userId,role:'provider',isActive:true}).select('_id').lean(), Shared.find({_id:{$in:[row.idDocumentId,row.idBackDocumentId]}}).lean()
 ]);
 return Boolean(user)&&p.current(row,app,profile,docs,shared);
}
module.exports={currentEvidence};
