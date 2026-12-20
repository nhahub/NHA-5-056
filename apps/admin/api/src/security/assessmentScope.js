const AppError = require('../utils/appError');
const statuses = ['needs_scheduling','scheduled','completed'];
const visibleStates = new Set(['assessment_pending','assessment_scheduled','assessment_in_progress','approved','failed','rejected','revoked','passed']);
const actions = new Set(['schedule_practical','start_practical','reschedule_practical','record_result','cancel_practical']);
const pick = (o, keys) => o ? Object.fromEntries(keys.filter(k=>Object.hasOwn(o,k)).map(k=>[k,o[k]])) : null;
function practicalQuery(query) {
  const status = query.status || 'needs_scheduling';
  if (!statuses.includes(status)) throw new AppError('Assessment queue status is invalid',400);
  return {...pick(query,['page','limit','q']),status,assessmentType:'practical',assessmentOnly:true};
}
function practicalDetail(detail) {
  const a=detail.application;
  if (!a || a.assessment?.type!=='practical' || (!visibleStates.has(a.status) && !detail.actions?.includes('schedule_practical'))) throw new AppError('Assessment not found',404);
  return {application:{...pick(a,['id','status']),assessment:pick(a.assessment,['type','status','result','scheduledTimezone','scorePercent'])},
    provider:pick(detail.provider,['id','fullName','profession']),
    service:{...pick(detail.service,['id','nameAr','nameEn','practicalChecklist']),assessment:pick(detail.service?.assessment,['requiredSkills','criteria'])},
    practicalExams:(detail.practicalExams||[]).map(exam=>pick(exam,['id','title','examType','scheduledAt','durationMinutes','timezone','meetingPlatform','meetingUrl','locationName','location','governorate','locationDetails','description','instructions','examinerName','evaluatorName','requiredSkills','criteria','checklist','status','result','overallScore','feedback','notes','completedAt','confirmedAt','resultRecordedAt','reschedulingHistory','rescheduleRequest'])).map(exam=>({...exam,reschedulingHistory:(exam.reschedulingHistory||[]).map(h=>pick(h,['examType','scheduledAt','durationMinutes','timezone','meetingPlatform','meetingUrl','locationName','location','governorate','locationDetails','description','rescheduledAt','reason'])),rescheduleRequest:pick(exam.rescheduleRequest,['status','reason','preferredTimes','requestedAt','decisionNote','resolvedAt','decidedAt'])})),
    actions:(detail.actions||[]).filter(a=>actions.has(a))};
}
function practicalList(items) {return items.map(i=>({...pick(i,['id','status','requestedAt','requirementsStatus','assessment']),provider:pick(i.provider,['id','fullName','profession']),service:pick(i.service,['id','code','nameAr','nameEn'])}));}
module.exports={practicalQuery,practicalDetail,practicalList};
