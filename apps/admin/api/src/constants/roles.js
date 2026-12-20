// Staff roles and the areas (permissions) an account can open.
// ROLE_RANK decides who can manage whom: a higher number outranks a lower one.

const ROLE_RANK = { owner: 3, 'super-admin': 2, admin: 1 };

// ['owner', 'super-admin', 'admin']
const ROLES = Object.keys(ROLE_RANK);

// Areas of the platform that can be opened for an account. The owner always has all of them.
// To add a new area, add its name here and nowhere else.
// 'medical': patients' private medical information (read and review). Give it only to medically qualified staff.
const PERMISSIONS = ['providers', 'patients', 'services', 'bookings', 'reports', 'balance', 'commission', 'feedback', 'medical', 'community',
  'provider_applications', 'service_applications', 'practical_exams', 'interviews', 'community_view', 'community_reports', 'community_delete_posts', 'community_delete_comments', 'community_categories', 'community_lock', 'community_seo', 'community_audit', 'staff_create_admin',
  'booking_verification_override', 'booking_completion_review'];

module.exports = { ROLE_RANK, ROLES, PERMISSIONS };
