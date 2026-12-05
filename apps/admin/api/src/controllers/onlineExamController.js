// Online exams over HTTP (v3): the builder, the preview, and the grading of attempts.
// Rules: services/onlineExamService.js. Input checks: validators/onlineExamValidator.js.
const catchAsync = require('../utils/catchAsync');
const requestContext = require('../utils/requestContext');
const service = require('../services/onlineExamService');
const bankService = require('../services/questionBankService');

const sendExam = (res, exam, statusCode = 200) => res.status(statusCode).json({ status: 'success', data: { exam } });

exports.list = catchAsync(async (req, res) => {
  const { exams, summary, total, page } = await service.list(req.query);
  res.status(200).json({ status: 'success', results: exams.length, total, page, data: { exams, summary } });
});

exports.get = catchAsync(async (req, res) => sendExam(res, await service.get(req.params.id)));
exports.preview = catchAsync(async (req, res) => sendExam(res, await service.preview(req.params.id)));
exports.create = catchAsync(async (req, res) => sendExam(res, await service.create(requestContext(req), req.body), 201));
exports.update = catchAsync(async (req, res) => sendExam(res, await service.update(requestContext(req), req.params.id, req.body)));
exports.publish = catchAsync(async (req, res) => sendExam(res, await service.publish(requestContext(req), req.params.id)));
exports.archive = catchAsync(async (req, res) => sendExam(res, await service.archive(requestContext(req), req.params.id)));

exports.attempts = catchAsync(async (req, res) => {
  const { attempts, summary, total, page } = await service.attempts(req.query);
  res.status(200).json({ status: 'success', results: attempts.length, total, page, data: { attempts, summary } });
});

exports.attempt = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: { attempt: await service.attempt(req.params.attemptId) } });
});

exports.grade = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: { attempt: await service.grade(requestContext(req), req.params.attemptId, req.body) } });
});

exports.releaseAttempt = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: { attempt: await service.releaseAttempt(requestContext(req), req.params.attemptId) } });
});

// Question Bank
exports.bankList = catchAsync(async (req, res) => {
  const { questions, total, page } = await bankService.list(req.query);
  res.status(200).json({ status: 'success', results: questions.length, total, page, data: { questions } });
});

exports.bankCreate = catchAsync(async (req, res) => {
  res.status(201).json({ status: 'success', data: { question: await bankService.create(requestContext(req), req.body) } });
});

exports.bankUpdate = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: { question: await bankService.update(requestContext(req), req.params.questionId, req.body) } });
});

exports.bankArchive = catchAsync(async (req, res) => {
  res.status(200).json({ status: 'success', data: { question: await bankService.archive(requestContext(req), req.params.questionId) } });
});
