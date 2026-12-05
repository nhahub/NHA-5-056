// Staff management over HTTP. The owner manages super-admins and admins; a super-admin manages admins.
// The rules (rank, who may give what, audit) live in services/staffService.js, the input checks in
// validators/staffValidator.js. The routes ask for the current password before any change (staffRoutes.js).

const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const staffService = require('../services/staffService');

const sendStaff = (res, statusCode, staff) => {
  res.status(statusCode).json({ status: 'success', data: { staff } });
};

// POST /staff   body: { name, email, password, passwordConfirm, role, permissions, currentPassword }
exports.createStaff = catchAsync(async (req, res) => {
  const { role, permissions, ...data } = req.body;
  sendStaff(res, 201, await staffService.create(requestContext(req), { data, role, permissions }));
});

// GET /staff?status=active|inactive|all&page=1&limit=20   (only staff below your own role)
exports.getAllStaff = catchAsync(async (req, res) => {
  const { staff, page } = await staffService.list(req.staff, req.query);
  res.status(200).json({ status: 'success', results: staff.length, page, data: { staff } });
});

// GET /staff/:id
exports.getStaff = catchAsync(async (req, res) => {
  sendStaff(res, 200, await staffService.get(req.staff, req.params.id));
});

// PATCH /staff/:id/permissions   body: { permissions: ['services', 'reports'], currentPassword }
exports.updatePermissions = catchAsync(async (req, res) => {
  sendStaff(res, 200, await staffService.updatePermissions(requestContext(req), req.params.id, req.body.permissions));
});

// PATCH /staff/:id/role   body: { role: 'admin', currentPassword }
exports.updateRole = catchAsync(async (req, res) => {
  sendStaff(res, 200, await staffService.updateRole(requestContext(req), req.params.id, req.body.role));
});

// PATCH /staff/:id/deactivate   body: { currentPassword }
exports.deactivateStaff = catchAsync(async (req, res) => {
  sendStaff(res, 200, await staffService.deactivate(requestContext(req), req.params.id));
});

// PATCH /staff/:id/reactivate   body: { currentPassword }
exports.reactivateStaff = catchAsync(async (req, res) => {
  sendStaff(res, 200, await staffService.reactivate(requestContext(req), req.params.id));
});

// PATCH /staff/:id/mfa/reset   body: { currentPassword }
// For a lost phone: turns the staff's two-factor off and ends all of their sessions.
exports.resetMfa = catchAsync(async (req, res) => {
  sendStaff(res, 200, await staffService.resetMfa(requestContext(req), req.params.id));
});
