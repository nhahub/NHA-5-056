// Interviews and practical exams of a provider application over HTTP. Both work the same way, so the same three
// handlers are built for each: schedule, update (status / result / notes) and reschedule.
// The rules live in services/assessmentService.js, the input checks in validators/assessmentValidator.js.

const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const assessmentService = require('../services/assessmentService');

// key is the name of the item in the answer: interview or practicalExam
const buildHandlers = (service, key) => ({
  // POST /provider-applications/:id/<kind>   body: { <type>, scheduledAt, meetingUrl | location, description }
  schedule: catchAsync(async (req, res) => {
    const item = await service.schedule(requestContext(req), req.params.id, req.body);
    res.status(201).json({ status: 'success', data: { [key]: item } });
  }),

  // PATCH /provider-applications/:id/<kind>/:itemId   body: { status?, result?, notes? }
  update: catchAsync(async (req, res) => {
    const item = await service.update(requestContext(req), req.params.id, req.params.itemId, req.body);
    res.status(200).json({ status: 'success', data: { [key]: item } });
  }),

  // POST /provider-applications/:id/<kind>/:itemId/reschedule   body: { scheduledAt, ... anything to change }
  reschedule: catchAsync(async (req, res) => {
    const { item, previous } = await service.reschedule(requestContext(req), req.params.id, req.params.itemId, req.body);
    res.status(201).json({ status: 'success', data: { [key]: item, previous } });
  }),
  // PATCH /provider-applications/:id/<kind>/:itemId/reschedule-request   body: { decision, scheduledAt?, note? }
  reviewReschedule: catchAsync(async (req, res) => {
    const { item, previous } = await service.reviewReschedule(requestContext(req), req.params.id, req.params.itemId, req.body);
    res.status(200).json({ status: 'success', data: { [key]: item, previous } });
  }),
});

exports.interviews = buildHandlers(assessmentService.interviews, 'interview');
exports.exams = buildHandlers(assessmentService.exams, 'practicalExam');
