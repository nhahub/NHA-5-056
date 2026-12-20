// Staff management rules. The owner manages super-admins and admins. A super-admin manages admins.
//   - you can only act on staff whose role is STRICTLY lower than yours (nobody can touch the owner)
//   - you can only give roles lower than yours, and only permissions you hold yourself
//   - every change is written to the audit log
// The shape of the input (role name, permission names, status filter) is checked first by validators/staffValidator.js.

const mongoose = require('mongoose');
const Staff = require('../models/staffModel');
const Session = require('../models/sessionModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const auditService = require('./auditService');
const mfaService = require('./mfaService');
const { ROLES, ROLE_RANK } = require('../constants');

const { allows, canGrant } = require('../security/staffPermissions');
const CREATE_ADMIN = 'staff_create_admin';
const checkDelegationTarget = (role, permissions) => {
  if (permissions.includes(CREATE_ADMIN) && role !== 'super-admin') {
    throw new AppError('Only a Super Admin can receive the Create Admin Accounts permission', 403, { code: 'INVALID_STAFF_DELEGATION_TARGET' });
  }
};
const outranks = (roleA, roleB) => ROLE_RANK[roleA] > ROLE_RANK[roleB];

// The role must be lower than the role of the staff who gives it
const checkCanGiveRole = (actor, role) => {
  if (!outranks(actor.role, role)) throw new AppError('You can only give roles lower than your own', 403);
};

// You can only give permissions you hold yourself. Keeping one the target already has is fine.
const checkCanGrant = (actor, permissions, target) => {
  const denied = permissions.filter((area) => !canGrant(actor, area) && !target?.permissions.includes(area));
  if (denied.length) {
    throw new AppError(`You cannot give permissions you do not have: ${denied.join(', ')}`, 403);
  }
};

// The staff with this id, if the actor outranks it
const findManageable = async (actor, id, { includeInactive = false } = {}) => {
  const staff = await Staff.findById(id).select('+active').setOptions({ includeInactive });
  if (!staff) throw new AppError('No staff found with that ID', 404);
  if (!outranks(actor.role, staff.role)) {
    throw new AppError('You can only manage staff with a lower role than yours', 403);
  }
  return staff;
};

// POST /staff   data: { name, email, password, passwordConfirm }
exports.create = async (ctx, { data, role, permissions }) => {
  // Re-read the authenticated actor after password reauthentication, not a client-supplied grant.
  if (ctx.staff?.active === false || !allows(ctx.staff, CREATE_ADMIN)) throw new AppError('Owner authorization is required to create admin accounts', 403, { code: 'STAFF_CREATE_ADMIN_REQUIRED' });
  const actor = await Staff.findById(ctx.staff._id);
  if (actor?.active === false || !allows(actor, CREATE_ADMIN)) throw new AppError('Owner authorization is required to create admin accounts', 403, { code: 'STAFF_CREATE_ADMIN_REQUIRED' });
  checkCanGiveRole(actor, role);
  checkDelegationTarget(role, permissions);
  checkCanGrant(actor, permissions);

  const staff = await Staff.create({ name: data.name, email: data.email, password: data.password, passwordConfirm: data.passwordConfirm, role, permissions, createdBy: actor._id });

  await auditService.record(ctx, 'staff.created', { target: staff._id, meta: { email: staff.email, role, permissions } });
  return staff;
};

// GET /staff?status=active|inactive|all&page=&limit=   (only staff below the actor's role, newest first)
exports.list = async (actor, query) => {
  const { page, limit, skip } = paginate(query);
  const status = query.status ?? 'active';

  // mongoose.trusted: this $in is ours, not user input, so sanitizeFilter must let it through
  const lowerRoles = ROLES.filter((role) => outranks(actor.role, role));
  const filter = { role: mongoose.trusted({ $in: lowerRoles }) };
  if (status === 'inactive') filter.active = false;

  const staff = await Staff.find(filter)
    .setOptions({ includeInactive: status !== 'active' }) // deactivated staff stay hidden unless asked for
    .select('+active')
    .sort({ createdAt: -1, _id: -1 })
    .skip(skip)
    .limit(limit);
  return { staff, page };
};

// GET /staff/:id
exports.get = (actor, id) => findManageable(actor, id, { includeInactive: true });

// PATCH /staff/:id/permissions
exports.updatePermissions = async (ctx, id, permissions) => {
  const staff = await findManageable(ctx.staff, id);
  checkDelegationTarget(staff.role, permissions);
  if (ctx.staff.role !== 'owner' && permissions.includes(CREATE_ADMIN) !== staff.permissions.includes(CREATE_ADMIN)) {
    throw new AppError('Only the Owner may change the Create Admin Accounts permission', 403);
  }
  checkCanGrant(ctx.staff, permissions, staff);

  const previousPermissions = [...staff.permissions];
  // Compare-and-set avoids overwriting concurrent grant changes or modifying a newly promoted staff account.
  const changed = await Staff.updateOne({_id:staff._id,role:staff.role,active:true,permissions:previousPermissions},{$set:{permissions}},{runValidators:true});
  if (!changed.matchedCount) throw new AppError('Staff access changed; reload before editing',409);
  staff.permissions = permissions;
  // Every protected request reads current grants; revoke sessions as well so old UI caches are discarded on next request.
  await Session.revokeAll(staff._id);

  await auditService.record(ctx, 'staff.permissions_changed', { target: staff._id, meta: { permissions, previousPermissions } });
  return staff;
};

// PATCH /staff/:id/role
exports.updateRole = async (ctx, id, role) => {
  const staff = await findManageable(ctx.staff, id);
  checkCanGiveRole(ctx.staff, role);

  // Do not leave a dormant privileged grant on a demoted account. Owner must revoke it first.
  checkDelegationTarget(role, staff.permissions);
  const previousRole = staff.role;
  const changed = await Staff.updateOne({_id:staff._id,role:previousRole,active:true,permissions:[...staff.permissions]},{$set:{role}},{runValidators:true});
  if (!changed.matchedCount) throw new AppError('Staff access changed; reload before editing',409);
  staff.role = role;
  await Session.revokeAll(staff._id);

  await auditService.record(ctx, 'staff.role_changed', { target: staff._id, meta: { role: staff.role, previousRole } });
  return staff;
};

// PATCH /staff/:id/deactivate
exports.deactivate = async (ctx, id) => {
  const staff = await findManageable(ctx.staff, id);
  staff.active = false;
  // Also cancels every token issued before now, so reactivating later does not bring old tokens back to life
  staff.passwordChangedAt = new Date();
  await staff.save();
  await Session.revokeAll(staff._id); // logs them out of every device

  await auditService.record(ctx, 'staff.deactivated', { target: staff._id });
  return staff;
};

// PATCH /staff/:id/reactivate
exports.reactivate = async (ctx, id) => {
  const staff = await findManageable(ctx.staff, id, { includeInactive: true });
  if (staff.active !== false) throw new AppError('This staff account is already active', 400);

  staff.active = true;
  await staff.save();

  await auditService.record(ctx, 'staff.reactivated', { target: staff._id });
  return staff;
};

// PATCH /staff/:id/mfa/reset
// For a lost phone: turns the staff's two-factor off and ends all of their sessions. If the role requires it,
// they set it up again at the next login. Only for staff below you (nobody can reset the owner here).
exports.resetMfa = async (ctx, id) => {
  const staff = await findManageable(ctx.staff, id);
  if (!staff.mfaEnabled) throw new AppError('Two-factor authentication is not on for this account', 400);

  await mfaService.resetMfa(staff._id);
  staff.mfaEnabled = false; // already saved by resetMfa; this only updates the copy we send back

  await auditService.record(ctx, 'mfa.reset', { target: staff._id });
  return staff;
};
