const validId=id=>typeof id==='string'&&/^[a-f0-9]{24}$/i.test(id);
export function notificationDestination(n,role){if(!['patient','provider'].includes(role))return null;const id=String(n.referenceId||'');const has=validId(id);const base=`/${role}`;
 switch(n.referenceType){
  case 'community_post':return has?`/community/post/${id}`:null;
  case 'booking':if(!has)return null;if(n.type==='chat_message')return `${base}/messages/booking/${id}`;return role==='provider'?`${base}/visits/${id}`:`${base}/bookings/${id}`;
  case 'request':if(role==='provider'){if(has&&/^(direct_request|counter_offer)/.test(n.type||''))return `${base}/requests?direct=${id}`;return n.type==='request_new_match'?`${base}/requests?tab=feed`:`${base}/requests`;}return has?`${base}/requests/${id}`:`${base}/requests`;
  case 'offer':return role==='provider'&&has?`${base}/requests?offer=${id}`:role==='patient'?`${base}/requests`:null;
  case 'application':return role==='provider'?((n.type?.startsWith('service_')||n.type==='assessment_result')&&has?`${base}/applications/${id}`:`${base}/setup`):null;
  case 'service_access':return role==='provider'&&has?`${base}/applications/${id}`:null;
  case 'interview':return role==='provider'?`${base}/setup`:null;
  case 'assessment':return role==='provider'?`${base}/assessments`:null;
  case 'verification':return role==='provider'?`${base}/setup`:`${base}/verification`;
  case 'review':return `${base}/reviews`;
  case 'report':return has?`${base}/reports/${id}`:`${base}/reports`;
  case 'topup':return role==='provider'?`${base}/wallet`:null;
  default:return null;
 }
}
