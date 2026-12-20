// Provider applications over HTTP: the review queue, the full details, and the review actions (start review,
// decide each document, ask for an interview, approve or reject). Needs the 'providers' permission.
// The rules live in services/providerApplicationService.js, the input checks in validators/providerApplicationValidator.js.

const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const providerApplicationService = require('../services/providerApplicationService');
const r2Service = require('../services/r2.service');

const sendApplication = (res, application) => res.status(200).json({ status: 'success', data: { application } });
const sendDocument = (res, document) => res.status(200).json({ status: 'success', data: { document } });

// GET /provider-applications?status=submitted&professionId=&page=1&limit=20   (oldest submitted first, like a queue)
exports.getAllApplications = catchAsync(async (req, res) => {
  const { applications, total, page } = await providerApplicationService.list(req.query);
  res.status(200).json({ status: 'success', results: applications.length, total, page, data: { applications } });
});

// GET /provider-applications/:id
exports.getApplication = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: await providerApplicationService.detail(req.params.id) });
});

// PATCH /provider-applications/:id/start-review   (submitted -> under_review)
exports.startReview = catchAsync(async (req, res) => {
  sendApplication(res, await providerApplicationService.startReview(requestContext(req), req.params.id));
});

// PATCH /provider-applications/:id/require-interview   (under_review -> interview_required)
exports.requireInterview = catchAsync(async (req, res) => {
  sendApplication(res, await providerApplicationService.requireInterview(requestContext(req), req.params.id));
});

// PATCH /provider-applications/:id/approve   (interview_required -> approved)
exports.approveApplication = catchAsync(async (req, res) => {
  sendApplication(res, await providerApplicationService.approve(requestContext(req), req.params.id));
});

// PATCH /provider-applications/:id/reject   body: { rejectionReason }   (under_review | interview_required -> rejected)
exports.rejectApplication = catchAsync(async (req, res) => {
  sendApplication(res, await providerApplicationService.reject(requestContext(req), req.params.id, req.body.rejectionReason));
});

// PATCH /provider-applications/:id/documents/:docId/approve
exports.approveDocument = catchAsync(async (req, res) => {
  const { id, docId } = req.params;
  sendDocument(res, await providerApplicationService.decideDocument(requestContext(req), id, docId, 'approved'));
});

// PATCH /provider-applications/:id/documents/:docId/reject   body: { rejectionReason }
exports.rejectDocument = catchAsync(async (req, res) => {
  const { id, docId } = req.params;
  sendDocument(
    res,
    await providerApplicationService.decideDocument(requestContext(req), id, docId, 'rejected', req.body.rejectionReason)
  );
});

// GET /provider-applications/:id/documents/:docId/download-url
// Returns a SHORT-LIVED presigned GET URL so the admin browser downloads the file straight from R2. The
// backend never proxies the bytes and never returns a permanent/public URL. The URL is never logged.
exports.getDocumentDownloadUrl = catchAsync(async (req, res) => {
  const { id, docId } = req.params;
  const document = await providerApplicationService.documentForDownload(id, docId);
  const resolved = await r2Service.resolveDocumentUrl(document.fileUrl, document.fileName);

  res.status(200).json({
    status: 'success',
    data: {
      url: resolved.url,
      provider: resolved.provider,
      expiresIn: resolved.expiresIn,
      fileName: document.fileName || null,
      documentType: document.documentType
    }
  });
});

// PATCH /provider-applications/:id/account { active, reason }   suspend or reactivate the provider's account
exports.setProviderAccount = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: await providerApplicationService.setAccountActive(requestContext(req), req.params.id, req.body || {}) });
});

exports.getIdentitySelfie = catchAsync(async (req,res) => {
  res.status(200).json({status:'success',data:await providerApplicationService.identitySelfie(requestContext(req),req.params.id)});
});
