// Request checks for /staff: role names, permission names and the list filter.
// The rank rules (who may give which role or permission to whom) need the actor and the target: staffService.js.

const AppError = require('../utils/appError');
const pick = require('../utils/pick');
const { validate } = require('./common');
const { ROLES, PERMISSIONS } = require('../constants');

// permissions must be an array of known area names. Returns it without duplicates.
const parsePermissions = (value) => {
  if (!Array.isArray(value) || !value.every((area) => PERMISSIONS.includes(area))) {
    throw new AppError(`permissions must be an array of: ${PERMISSIONS.join(', ')}`, 400);
  }
  return [...new Set(value)];
};

const checkRoleName = (role) => {
  if (!ROLES.includes(role)) throw new AppError(`Invalid role. Allowed roles: ${ROLES.join(', ')}`, 400);
};

// GET /staff?status=active|inactive|all
exports.list = validate((req) => {
  if (!['active', 'inactive', 'all'].includes(req.query.status ?? 'active')) {
    throw new AppError('status must be active, inactive or all', 400);
  }
});

// POST /staff   { name, email, password, passwordConfirm, role (default admin), permissions (default []) }
exports.create = validate((req) => {
  const role = req.body.role === undefined ? 'admin' : req.body.role;
  const permissions = parsePermissions(req.body.permissions === undefined ? [] : req.body.permissions);
  checkRoleName(role);
  req.body = { ...pick(req.body, 'name', 'email', 'password', 'passwordConfirm'), role, permissions };
});

// PATCH /staff/:id/permissions   { permissions }
exports.permissions = validate((req) => {
  req.body = { permissions: parsePermissions(req.body.permissions) };
});

// PATCH /staff/:id/role   { role }
exports.role = validate((req) => {
  checkRoleName(req.body.role);
  req.body = { role: req.body.role };
});
