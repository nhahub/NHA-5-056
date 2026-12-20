// Provider service applications over HTTP (v3). The rules live in services/serviceApplicationService.js, the input
// checks in validators/serviceApplicationValidator.js. Every action answers the full detail of the application.
const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const service = require('../services/serviceApplicationService');
const r2Service = require('../services/r2.service');

const scope = require('../security/assessmentScope');
const sendDetail = (req, res, detail, statusCode = 200) => {
  const full = req.staff.hasPermission('service_applications');
  const data = full ? {...detail, actions: (detail.actions||[]).filter(a=>req.staff.hasPermission('practical_exams') || !['schedule_practical','start_practical','reschedule_practical','record_result','cancel_practical','set_assessment'].includes(a))} : scope.practicalDetail(detail);
  return res.status(statusCode).json({status:'success',data});
};

// GET /service-applications
exports.list = catchAsync(async (req, res) => {
  const full = req.staff.hasPermission('service_applications');
  const { applications, summary, total, page } = await service.list(full ? req.query : scope.practicalQuery(req.query));
  res.status(200).json({ status: 'success', results: applications.length, total, page, data: { applications: full ? applications : scope.practicalList(applications), summary } });
});

// GET /service-applications/:id
exports.detail = catchAsync(async (req, res) => sendDetail(req, res, await service.detail(req.params.id)));

exports.approveDocument = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.approveDocument(requestContext(req), req.params.id, req.params.docId))
);

exports.rejectDocument = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.rejectDocument(requestContext(req), req.params.id, req.params.docId, req.body))
);

exports.getDocumentDownloadUrl = catchAsync(async (req, res) => {
  const document = await service.documentForDownload(req.params.id, req.params.docId);
  const resolved = await r2Service.resolveDocumentUrl(document.fileUrl, document.fileName);
  res.status(200).json({
    status: 'success',
    data: {
      url: resolved.url,
      provider: resolved.provider,
      expiresIn: resolved.expiresIn,
      fileName: document.fileName || null,
      documentType: document.documentType,
    },
  });
});

exports.addNote = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.addInternalNote(requestContext(req), req.params.id, req.body), 201)
);

exports.startReview = catchAsync(async (req, res) => sendDetail(req, res, await service.startReview(requestContext(req), req.params.id)));

exports.approveRequirements = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.approveRequirements(requestContext(req), req.params.id, req.body))
);

exports.requestInfo = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.requestInfo(requestContext(req), req.params.id, req.body))
);

exports.setAssessment = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.setAssessment(requestContext(req), req.params.id, req.body))
);

exports.schedulePractical = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.schedulePractical(requestContext(req), req.params.id, req.body, req.extras || {}), 201)
);

exports.updatePractical = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.updatePractical(requestContext(req), req.params.id, req.params.examId, req.body, req.extras || {}))
);

exports.startPractical = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.startPractical(requestContext(req), req.params.id, req.params.examId))
);

exports.recordPracticalResult = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.recordPracticalResult(requestContext(req), req.params.id, req.params.examId, req.body))
);

exports.cancelPractical = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.cancelPractical(requestContext(req), req.params.id, req.params.examId, req.body || {}))
);

exports.reviewPracticalReschedule = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.reviewPracticalReschedule(requestContext(req), req.params.id, req.params.examId, req.body))
);

exports.onlineExamDeprecated = (_req, res) => {
  res.status(410).json({
    status: 'fail',
    message: 'Online exams for service applications have been removed. Schedule a practical assessment appointment instead.',
  });
};

exports.allowRetake = catchAsync(async (req, res) =>
  sendDetail(req, res, await service.allowRetake(requestContext(req), req.params.id, req.body))
);

exports.approve = catchAsync(async (req, res) => sendDetail(req, res, await service.approve(requestContext(req), req.params.id)));

exports.reject = catchAsync(async (req, res) => sendDetail(req, res, await service.reject(requestContext(req), req.params.id, req.body)));

exports.revoke = catchAsync(async (req, res) => sendDetail(req, res, await service.revoke(requestContext(req), req.params.id, req.body)));
