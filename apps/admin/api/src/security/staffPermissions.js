// Legacy broad grants remain valid. New grants never imply a broad module.
const { PERMISSIONS } = require('../constants/roles');
const communityActions = ['community_reports','community_delete_posts','community_delete_comments','community_categories','community_lock','community_seo','community_audit'];
const legacy = { provider_applications:'providers', interviews:'providers', service_applications:'services', practical_exams:'services', ...Object.fromEntries(communityActions.map(p=>[p,'community'])), community_view:'community' };
function allows(staff, permission) {
  if (!staff || !PERMISSIONS.includes(permission) || !['owner','super-admin','admin'].includes(staff.role)) return false;
  if (staff.role === 'owner') return true;
  const grants = Array.isArray(staff.permissions) ? staff.permissions : [];
  const elevated = staff.role === 'super-admin';
  if (['community_seo','community_audit'].includes(permission) && !elevated) return false;
  if (permission === 'staff_create_admin') return elevated && grants.includes(permission);
  if (grants.includes(permission)) return true;
  if (permission === 'community_view' && communityActions.some(p=>allows(staff,p))) return true;
  if (permission === 'community_categories' && !elevated) return false; // explicit grant is required for a regular admin
  return Boolean(legacy[permission] && grants.includes(legacy[permission]));
}
// Delegation is intentionally based on explicit grants, not implied permissions.
function canGrant(actor, permission) {
  if (permission === 'staff_create_admin') return actor?.role === 'owner';
  return PERMISSIONS.includes(permission) && (actor?.role==='owner' || (actor?.role==='super-admin' && Array.isArray(actor.permissions) && actor.permissions.includes(permission)));
}
module.exports={allows,canGrant};
