// Mirrors admin/api/src/security/staffPermissions.js. Server remains authoritative.
const communityActions = ['community_reports','community_delete_posts','community_delete_comments','community_categories','community_lock','community_seo','community_audit'];
const legacy: Record<string,string> = { provider_applications:'providers', interviews:'providers', service_applications:'services', practical_exams:'services', ...Object.fromEntries(communityActions.map(p=>[p,'community'])), community_view:'community' };
export function allowsStaff(role: string|null|undefined, grants: readonly string[], permission: string): boolean {
  if (!role || !['owner','super-admin','admin'].includes(role) || !['providers','patients','services','bookings','reports','balance','commission','feedback','medical','community','provider_applications','service_applications','practical_exams','interviews','community_view','staff_create_admin','booking_verification_override','booking_completion_review',...communityActions].includes(permission)) return false;
  if(role==='owner') return true;
  const elevated=role==='super-admin';
  if(['community_seo','community_audit'].includes(permission)&&!elevated) return false;
  if(permission==='staff_create_admin') return elevated && grants.includes(permission);
  if(grants.includes(permission)) return true;
  if(permission==='community_view'&&communityActions.some(p=>allowsStaff(role,grants,p))) return true;
  if(permission==='community_categories'&&!elevated) return false;
  return Boolean(legacy[permission]&&grants.includes(legacy[permission]));
}

/** Owner-only delegation is role-bound, never inherited from a broad grant. */
export function canDelegateStaffPermission(actorRole: string, grants: readonly string[], targetRole: string, permission: string): boolean {
  if (permission === 'staff_create_admin') return actorRole === 'owner' && targetRole === 'super-admin';
  return actorRole === 'owner' || (actorRole === 'super-admin' && grants.includes(permission));
}
