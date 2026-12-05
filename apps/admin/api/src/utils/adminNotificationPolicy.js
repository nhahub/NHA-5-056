// An inbox broadcast is permission-scoped, never globally read by a single member.
function visibility(staff, trusted=x=>x) {
  if(!staff?._id) throw new Error('Authenticated staff required');
  const recipient={$or:[{staffId:null},{staffId:staff._id}]};
  if(staff.role==='owner') return recipient;
  const permissions=Array.isArray(staff.permissions)?staff.permissions:[];
  return {$and:[recipient,{$or:[{permission:null},{permission:trusted({$in:permissions})}]}]};
}
const unread=(staff,trusted=x=>x)=>({readBy:trusted({$ne:staff._id})});
const isRead=(n,staff)=>(n.readBy||[]).some(id=>String(id)===String(staff._id));
module.exports={visibility,unread,isRead};
