// Service categories over HTTP (v3). Rules and the body reader: services/serviceCategoryService.js.
const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const service = require('../services/serviceCategoryService');

const send = (res, statusCode, category) => res.status(statusCode).json({ status: 'success', data: { category } });

// GET /service-categories?active=true|false|all   (small list: not paginated)
exports.list = catchAsync(async (req, res) => {
  const active = ['true', 'false', 'all'].includes(req.query.active) ? req.query.active : 'all';
  const categories = await service.list({ active });
  res.status(200).json({ status: 'success', results: categories.length, total: categories.length, data: { categories } });
});

exports.get = catchAsync(async (req, res) => send(res, 200, await service.get(req.params.id)));

exports.create = catchAsync(async (req, res) => {
  send(res, 201, await service.create(requestContext(req), service.readBody(req.body, { partial: false })));
});

exports.update = catchAsync(async (req, res) => {
  send(res, 200, await service.update(requestContext(req), req.params.id, service.readBody(req.body, { partial: true })));
});

exports.activate = catchAsync(async (req, res) => {
  send(res, 200, await service.update(requestContext(req), req.params.id, { isActive: true }));
});

exports.deactivate = catchAsync(async (req, res) => {
  send(res, 200, await service.update(requestContext(req), req.params.id, { isActive: false }));
});
