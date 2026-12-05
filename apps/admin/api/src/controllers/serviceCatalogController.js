// The service catalog over HTTP (v3): list, one service, create, edit, publish, activate, deactivate and archive.
// The rules live in services/serviceCatalogService.js, the input checks in validators/catalogValidator.js.
const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const serviceCatalogService = require('../services/serviceCatalogService');

const sendItem = (res, statusCode, catalogItem) => res.status(statusCode).json({ status: 'success', data: { catalogItem } });

// GET /service-catalog?status=&isActive=&categoryId=&professionId=&assessmentType=&featured=&q=&page=1&limit=20
exports.getAllItems = catchAsync(async (req, res) => {
  const { catalogItems, total, page } = await serviceCatalogService.list(req.query);
  res.status(200).json({ status: 'success', results: catalogItems.length, total, page, data: { catalogItems } });
});

// GET /service-catalog/:id
exports.getItem = catchAsync(async (req, res) => {
  sendItem(res, 200, await serviceCatalogService.get(req.params.id));
});

// POST /service-catalog
exports.createItem = catchAsync(async (req, res) => {
  sendItem(res, 201, await serviceCatalogService.create(requestContext(req), req.body));
});

// PATCH /service-catalog/:id
exports.updateItem = catchAsync(async (req, res) => {
  sendItem(res, 200, await serviceCatalogService.update(requestContext(req), req.params.id, req.body));
});

// PATCH /service-catalog/:id/publish
exports.publishItem = catchAsync(async (req, res) => {
  sendItem(res, 200, await serviceCatalogService.publish(requestContext(req), req.params.id));
});

// PATCH /service-catalog/:id/activate
exports.activateItem = catchAsync(async (req, res) => {
  sendItem(res, 200, await serviceCatalogService.activate(requestContext(req), req.params.id));
});

// PATCH /service-catalog/:id/deactivate
exports.deactivateItem = catchAsync(async (req, res) => {
  sendItem(res, 200, await serviceCatalogService.deactivate(requestContext(req), req.params.id));
});

// PATCH /service-catalog/:id/archive
exports.archiveItem = catchAsync(async (req, res) => {
  sendItem(res, 200, await serviceCatalogService.archive(requestContext(req), req.params.id));
});
