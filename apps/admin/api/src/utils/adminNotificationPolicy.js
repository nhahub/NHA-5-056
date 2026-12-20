// An inbox broadcast is permission-scoped, never globally read by a single member.
function visibility(staff, trusted=x=>x) {
  if(!staff?._id) throw new Error('Authenticated staff required');
  const recipient={$or:[{staffId:null},{staffId:staff._id}]};
  if(staff.role==='owner') return recipient;
  const {allows}=require('../security/staffPermissions');
  const permissions=(Array.isArray(staff.permissions)?staff.permissions:[]).filter(p=>!p.startsWith('community_') && p!=='community');
  const scopes=[{permission:null},{permission:trusted({$in:permissions})}];
  if(allows(staff,'community_reports')) scopes.push({permission:trusted({$in:['community','community_reports']}),type:'community_report'});
  if(allows(staff,'provider_applications')) scopes.push({permission:'providers',entityType:'provider_application'});
  if(allows(staff,'service_applications')) scopes.push({permission:'services',entityType:'service_access'});
  return {$and:[recipient,{$or:scopes}]};
}
const unread=(staff,trusted=x=>x)=>({readBy:trusted({$ne:staff._id})});
const isRead=(n,staff)=>(n.readBy||[]).some(id=>String(id)===String(staff._id));
module.exports={visibility,unread,isRead};
