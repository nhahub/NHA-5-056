const Rating=require('../models/ratingModel');
const Provider=require('../models/providerProfileModel');
const {visibility,summary}=require('../utils/feedbackPolicy');
async function getSummary(providerId,session=null){return summary(await Rating.aggregate([{$match:{providerProfileId:providerId,...visibility}},{$group:{_id:'$stars',count:{$sum:1}}}]).session(session));}
async function updateSummary(providerId,session){const result=await getSummary(providerId,session);await Provider.updateOne({_id:providerId},{$set:{ratingAvg:result.ratingAvg,ratingCount:result.ratingCount}},{session});return result;}
async function batchSummary(ids){if(!ids.length)return new Map();const rows=await Rating.aggregate([{$match:{providerProfileId:{$in:ids},...visibility}},{$group:{_id:{provider:'$providerProfileId',stars:'$stars'},count:{$sum:1}}}]);const groups=new Map();for(const r of rows){const key=String(r._id.provider);if(!groups.has(key))groups.set(key,[]);groups.get(key).push({_id:r._id.stars,count:r.count});}return new Map([...groups].map(([id,rows])=>[id,summary(rows)]));}
module.exports={getSummary,updateSummary,batchSummary};
