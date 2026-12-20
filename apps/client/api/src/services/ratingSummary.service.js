const Rating=require('../models/Rating');
const Provider=require('../models/ProviderProfile');
const {visibility,summary}=require('../utils/feedbackPolicy');
async function getSummary(providerId,session=null){return summary(await Rating.aggregate([{$match:{providerProfileId:providerId,...visibility}},{$group:{_id:'$stars',count:{$sum:1}}}]).session(session));}
async function updateSummary(providerId,session){const result=await getSummary(providerId,session);await Provider.updateOne({_id:providerId},{$set:{ratingAvg:result.ratingAvg,ratingCount:result.ratingCount}},{session});return result;}
async function batchSummary(ids){if(!ids.length)return new Map();const rows=await Rating.aggregate([{$match:{providerProfileId:{$in:ids},...visibility}},{$group:{_id:{provider:'$providerProfileId',stars:'$stars'},count:{$sum:1}}}]);const groups=new Map();for(const r of rows){const key=String(r._id.provider);if(!groups.has(key))groups.set(key,[]);groups.get(key).push({_id:r._id.stars,count:r.count});}return new Map([...groups].map(([id,rows])=>[id,summary(rows)]));}
// Only public service labels are returned. A historical rating without its completed booking
// is not represented as verified, even when legacy publication policy permits its display.
async function publicRows(ratings){
  if(!ratings.length)return [];
  const {Booking}=require('../models/Booking');
  const bookings=await Booking.find({_id:{$in:ratings.map(r=>r.bookingId)}}).select('status patientUserId providerId catalogId serviceId').populate('catalogId','nameAr nameEn').populate('serviceId','title').lean();
  const byId=new Map(bookings.map(b=>[String(b._id),b]));
  return ratings.map(r=>{const b=byId.get(String(r.bookingId));const verifiedBooking=Boolean(b&&b.status==='completed'&&String(b.patientUserId)===String(r.patientUserId)&&String(b.providerId)===String(r.providerProfileId));return {id:r._id,stars:r.stars,comment:r.comment,createdAt:r.createdAt,publishedAt:r.publishedAt||r.createdAt,verifiedBooking,service:verifiedBooking?(b.catalogId?{nameAr:b.catalogId.nameAr,nameEn:b.catalogId.nameEn}:b.serviceId?{title:b.serviceId.title}:null):null};});
}
module.exports={getSummary,updateSummary,batchSummary,publicRows};
