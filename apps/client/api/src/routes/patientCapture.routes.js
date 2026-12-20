const express = require('express');
function captureRouter(service) {
const router = express.Router();
const { handle, httpError } = require('../utils/httpError');
const { handleMemoryDocumentUpload } = require('../middleware/memoryUpload.middleware');
router.use((req, res, next) => { res.set('Cache-Control', 'private, no-store'); next(); });
const response = (res, data, status = 200) => res.status(status).json({ success: true, data });
const credentials = req => ({ captureId: req.get('x-capture-id'), secret: req.get('x-capture-secret') });
// Mounted under existing authenticated patient router. Mobile must sign in to the same patient account.
const assistance = require('../services/verificationAssistance.service');
router.get('/assistance', handle(async (req,res) => response(res,await assistance.status(req.user))));
router.post('/assistance', handle(async (req,res) => response(res,await assistance.request(req.user))));
router.post('/assistance/cancel', handle(async (req,res) => response(res,await assistance.cancel(req.user,req.body?.revision))));
router.post('/sessions', handle(async (req, res) => response(res, await service.issue(req.user._id), 201)));
router.get('/sessions/:id', handle(async (req, res) => response(res, await service.status(req.user._id, req.params.id))));
router.delete('/sessions/:id', handle(async (req, res) => response(res, await service.cancel(req.user._id, req.params.id))));
router.post('/inspect', handle(async (req, res) => response(res, await service.inspect(req.user._id, credentials(req)))));
router.post('/upload', handle(async (req, res, next) => { if (req.get('x-capture-consent') !== 'true') throw httpError(400, 'Capture consent is required.', 'CAPTURE_CONSENT_REQUIRED'); await service.inspect(req.user._id, credentials(req)); next(); }), handleMemoryDocumentUpload, handle(async (req, res) => response(res, await service.upload(req.user, credentials(req), req.file), 201)));
return router;
}
module.exports = captureRouter(require('../services/patientCapture.service'));
module.exports.captureRouter = captureRouter;
