// Provider types over HTTP (the `professions` collection, v3): any logged-in staff reads them; the owner and
// super-admins create, edit, activate and deactivate them.
// The input is checked by validators/professionValidator.js; the rules live in services/professionService.js.
const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const professionService = require('../services/professionService');

const sendProfession = (res, statusCode, profession) => {
  res.status(statusCode).json({ status: 'success', data: { profession } });
};

// GET /professions?status=draft|active|inactive|all&active=true|false|all&q=   (not paginated)
exports.getAllProfessions = catchAsync(async (req, res) => {
  const professions = await professionService.list(req.query);
  res.status(200).json({ status: 'success', results: professions.length, total: professions.length, data: { professions } });
});

// GET /professions/:id
exports.getProfession = catchAsync(async (req, res) => {
  sendProfession(res, 200, await professionService.get(req.params.id));
});

// POST /professions   body: the provider type form (status draft = "Save draft", active = "Save and activate")
exports.createProfession = catchAsync(async (req, res) => {
  sendProfession(res, 201, await professionService.create(requestContext(req), req.body));
});

// PATCH /professions/:id   body: any editable field. code never changes.
exports.updateProfession = catchAsync(async (req, res) => {
  sendProfession(res, 200, await professionService.update(requestContext(req), req.params.id, req.body));
});

// PATCH /professions/:id/activate | /deactivate
exports.activateProfession = catchAsync(async (req, res) => {
  sendProfession(res, 200, await professionService.setActive(requestContext(req), req.params.id, true));
});
exports.deactivateProfession = catchAsync(async (req, res) => {
  sendProfession(res, 200, await professionService.setActive(requestContext(req), req.params.id, false));
});
