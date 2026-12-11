// What a report can be about, by who is reported. A patient reports a provider; a provider reports a patient.
// The older categories stay valid for existing cases.
const reportCategories = {
  provider: ['inappropriate_conduct','harassment','verbal_abuse','fraud','safety','unprofessional','missed_appointment','service_quality','booking_issue','incorrect_information','other'],
  patient: ['inappropriate_conduct','harassment','verbal_abuse','fraud','safety','booking_issue','missed_appointment','other']
};
const categories = [...new Set([...reportCategories.provider, ...reportCategories.patient])];
// What an admin did about a case (recorded on the case and in the audit log; the account actions themselves are
// taken from the patient or provider screen)
const adminOutcomes = ['no_violation','warning_issued','account_suspended','account_reactivated','booking_reviewed','referred','other'];
const transitions = {submitted:['under_review','rejected'],under_review:['waiting_for_user','resolved','rejected'],waiting_for_user:['under_review','resolved','rejected'],resolved:['closed'],rejected:['closed'],closed:[]};
const visibility = {$or:[{visibility:'published'},{visibility:{$exists:false}}]};
const validStars = n => typeof n==='number' && Number.isInteger(n) && n>=1 && n<=5;
function summary(rows){const distribution={1:0,2:0,3:0,4:0,5:0};let count=0,sum=0;for(const r of rows){if(validStars(r._id)){distribution[r._id]=r.count;count+=r.count;sum+=r._id*r.count;}}return {ratingAvg:count?Math.round(sum/count*10)/10:null,ratingCount:count,distribution};}
function canReply(c,userId){return c.status==='waiting_for_user' && String(c.awaitingUserId)===String(userId);}
function participant(c,userId){return String(c.reporterUserId)===String(userId) || (c.reportedInvited===true && String(c.reportedUserId)===String(userId));}
function userCase(c,userId){const own=String(c.reporterUserId)===String(userId);return {id:c._id,bookingId:c.bookingId,category:own?c.category:null,description:own?c.description:null,status:c.status,createdAt:c.createdAt,updatedAt:c.updatedAt,canReply:canReply(c,userId),role:own?'reporter':'reported',events:(c.events||[]).filter(e=>e.audience===(own?'reporter':'reported')).map(e=>({id:e._id,type:e.type,actorRole:e.actorRole,text:e.text,previous:e.previous,next:e.next,createdAt:e.createdAt,attachments:(e.attachments||[]).map(a=>({id:a._id,name:a.name}))}))};}
module.exports={reportCategories,adminOutcomes,categories,transitions,visibility,validStars,summary,canReply,participant,userCase};
