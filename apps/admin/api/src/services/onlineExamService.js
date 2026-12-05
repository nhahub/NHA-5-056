// The online exam builder (v3) and the grading of attempts. The owner and super-admins build exams; staff with the
// services permission read them, preview them and grade short answers.
// A draft can change freely. Publishing locks the question set (attempts point at question ids): after that only the
// title, the instructions and the availability window can change. Exams are archived, never deleted.
// Grading: multiple choice and true/false are graded by the Client API when the provider submits; short answers wait
// here. When the last short answer is graded the attempt is final and the service application becomes passed/failed.
const mongoose = require('mongoose');
const OnlineExam = require('../models/onlineExamModel');
const ExamAttempt = require('../models/examAttemptModel');
const ServiceCatalog = require('../models/serviceCatalogModel');
const ServiceCategory = require('../models/serviceCategoryModel');
const ProviderServiceAccess = require('../models/providerServiceAccessModel');
const ProviderProfile = require('../models/providerProfileModel');
const AppError = require('../utils/appError');
const paginate = require('../utils/paginate');
const escapeRegex = require('../utils/escapeRegex');
const inTransaction = require('../utils/inTransaction');
const auditService = require('./auditService');
const { notifyProvider, eventKey } = require('./notificationService');
const { CHANGED_MEANWHILE } = require('../constants');

const { trusted } = mongoose;
const LOCKED_AFTER_PUBLISH = [
  'catalogId',
  'durationMinutes',
  'passingScore',
  'maxAttempts',
  'questions',
  'randomizeQuestions',
  'randomizeAnswers',
  'showResultsPolicy',
];

const totalOf = (exam) => (exam.questions || []).reduce((sum, question) => sum + (question.points || 0), 0);

// The builder shape: correct answers as indices/boolean (admin only)
const shapeQuestion = (question, { withAnswers }) => {
  const options = (question.options || []).map((option) => ({
    id: option._id,
    text: option.text,
    textEn: option.textEn || option.text || '',
    textAr: option.textAr || '',
  }));
  const out = {
    id: question._id,
    type: question.type,
    text: question.text,
    textEn: question.textEn || question.text || '',
    textAr: question.textAr || '',
    isRequired: question.isRequired !== false,
    bankQuestionId: question.bankQuestionId || null,
    points: question.points,
    options,
  };
  if (withAnswers) {
    out.explanationEn = question.explanationEn || '';
    out.explanationAr = question.explanationAr || '';
    if (question.type === 'mcq') out.correctOptionIndex = options.findIndex((o) => String(o.id) === String(question.correctOptionId));
    if (question.type === 'multi_select') {
      const idSet = new Set((question.correctOptionIds || []).map(String));
      out.correctOptionIndices = options.map((o, idx) => (idSet.has(String(o.id)) ? idx : -1)).filter((idx) => idx >= 0);
    }
    if (question.type === 'true_false') out.correctBoolean = question.correctBoolean;
  }
  return out;
};

const shape = (exam, { withAnswers = true, catalog, category, counts, assignedCount } = {}) => ({
  id: exam._id,
  code: exam.code || null,
  title: exam.title,
  titleEn: exam.titleEn || exam.title || '',
  titleAr: exam.titleAr || '',
  descriptionEn: exam.descriptionEn || '',
  descriptionAr: exam.descriptionAr || '',
  categoryId: exam.categoryId || null,
  category: category ? { id: category._id, code: category.code, nameAr: category.nameAr, nameEn: category.nameEn } : null,
  catalogId: exam.catalogId || null,
  catalog: catalog ? { id: catalog._id, code: catalog.code, nameAr: catalog.nameAr, nameEn: catalog.nameEn } : null,
  instructions: exam.instructions || '',
  instructionsEn: exam.instructionsEn || exam.instructions || '',
  instructionsAr: exam.instructionsAr || '',
  durationMinutes: exam.durationMinutes,
  passingScore: exam.passingScore,
  maxAttempts: exam.maxAttempts,
  randomizeQuestions: exam.randomizeQuestions === true,
  randomizeAnswers: exam.randomizeAnswers === true,
  showResultsPolicy: exam.showResultsPolicy || 'immediate',
  showCorrectAnswersAfterGrading: exam.showCorrectAnswersAfterGrading === true,
  timezone: exam.timezone || 'Africa/Cairo',
  startAt: exam.startAt || null,
  endAt: exam.endAt || null,
  status: exam.status,
  publishedAt: exam.publishedAt || null,
  questionsCount: (exam.questions || []).length,
  totalPoints: totalOf(exam),
  questions: [...(exam.questions || [])].sort((a, b) => (a.order || 0) - (b.order || 0)).map((q) => shapeQuestion(q, { withAnswers })),
  attemptsCount: counts?.total ?? undefined,
  pendingGradingCount: counts?.pending ?? undefined,
  assignedCount: assignedCount ?? undefined,
  createdAt: exam.createdAt,
  updatedAt: exam.updatedAt,
});

// The builder sends correctOptionIndex / correctOptionIndices and optional ids: build stored questions cleanly
const buildQuestions = (questions) =>
  questions.map((question) => {
    const stored = {
      type: question.type,
      text: question.text || question.textEn || question.textAr,
      textEn: question.textEn || '',
      textAr: question.textAr || '',
      explanationEn: question.explanationEn || '',
      explanationAr: question.explanationAr || '',
      isRequired: question.isRequired !== false,
      points: question.points,
      order: question.order,
    };
    if (question.id) stored._id = question.id;
    if (question.bankQuestionId) stored.bankQuestionId = question.bankQuestionId;
    if (question.type === 'mcq' || question.type === 'multi_select') {
      stored.options = question.options.map((option) => ({
        _id: option.id || new mongoose.Types.ObjectId(),
        text: option.text || option.textEn || option.textAr,
        textEn: option.textEn || '',
        textAr: option.textAr || '',
      }));
      if (question.type === 'mcq') {
        stored.correctOptionId = stored.options[question.correctOptionIndex]._id;
      } else {
        stored.correctOptionIds = (question.correctOptionIndices || []).map((idx) => stored.options[idx]._id);
      }
    }
    if (question.type === 'true_false') stored.correctBoolean = question.correctBoolean;
    return stored;
  });

const checkCatalog = async (catalogId) => {
  if (!catalogId) return null;
  const catalog = await ServiceCatalog.findById(catalogId).select('code nameAr nameEn').lean();
  if (!catalog) throw new AppError('catalogId: no such service', 400);
  return catalog;
};

const checkCategory = async (categoryId) => {
  if (!categoryId) return null;
  const category = await ServiceCategory.findById(categoryId).select('code nameAr nameEn').lean();
  if (!category) throw new AppError('categoryId: no such category', 400);
  return category;
};

const findExam = async (id) => {
  const exam = await OnlineExam.findById(id);
  if (!exam) throw new AppError('No online exam found with that ID', 404);
  return exam;
};

const audit = (ctx, action, exam, meta = {}) =>
  auditService.record(ctx, action, { target: exam._id, targetModel: 'OnlineExam', meta: { title: exam.title, ...meta } });

// ---------- exams ----------

// GET /online-exams?status=&catalogId=&categoryId=&sortBy=&sortOrder=&q=&page=&limit=
exports.list = async (query) => {
  const { page, limit, skip } = paginate(query);
  const filter = {};
  if (query.status && query.status !== 'all') filter.status = query.status;
  else if (!query.status) filter.status = trusted({ $ne: 'archived' });
  if (query.catalogId) filter.catalogId = query.catalogId;
  if (query.categoryId) filter.categoryId = query.categoryId;
  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ title: pattern }, { titleEn: pattern }, { titleAr: pattern }, { code: pattern }];
  }

  const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
  const sortField = ['updatedAt', 'createdAt', 'title'].includes(query.sortBy) ? query.sortBy : 'updatedAt';

  const [exams, total, statusBuckets, attemptStats, assignedStats] = await Promise.all([
    OnlineExam.find(filter).sort({ [sortField]: sortOrder, _id: -1 }).skip(skip).limit(limit).lean(),
    OnlineExam.countDocuments(filter),
    OnlineExam.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    ExamAttempt.aggregate([
      {
        $group: {
          _id: null,
          totalAttempts: { $sum: 1 },
          awaitingGrading: { $sum: { $cond: [{ $eq: ['$status', 'submitted'] }, 1, 0] } },
        },
      },
    ]),
    ProviderServiceAccess.aggregate([
      { $match: { 'assessment.onlineExamId': trusted({ $ne: null }) } },
      { $group: { _id: '$assessment.onlineExamId', count: { $sum: 1 } } },
    ]),
  ]);

  const ids = exams.map((exam) => exam._id);
  const [catalogs, categories, counts] = await Promise.all([
    ServiceCatalog.find({ _id: trusted({ $in: exams.map((e) => e.catalogId).filter(Boolean) }) }).select('code nameAr nameEn').lean(),
    ServiceCategory.find({ _id: trusted({ $in: exams.map((e) => e.categoryId).filter(Boolean) }) }).select('code nameAr nameEn').lean(),
    ids.length
      ? ExamAttempt.aggregate([
          { $match: { examId: trusted({ $in: ids }) } },
          {
            $group: {
              _id: '$examId',
              total: { $sum: 1 },
              pending: { $sum: { $cond: [{ $eq: ['$status', 'submitted'] }, 1, 0] } },
            },
          },
        ])
      : [],
  ]);

  const catalogOf = new Map(catalogs.map((c) => [String(c._id), c]));
  const categoryOf = new Map(categories.map((c) => [String(c._id), c]));
  const countOf = new Map(counts.map((row) => [String(row._id), row]));
  const assignedOf = new Map(assignedStats.map((row) => [String(row._id), row.count]));

  const statusMap = new Map(statusBuckets.map((b) => [b._id, b.count]));
  const draftExams = statusMap.get('draft') || 0;
  const publishedExams = statusMap.get('published') || 0;
  const archivedExams = statusMap.get('archived') || 0;
  const summary = {
    totalExams: draftExams + publishedExams + archivedExams,
    publishedExams,
    draftExams,
    archivedExams,
    assignedExams: assignedStats.length,
    totalAttempts: attemptStats[0]?.totalAttempts || 0,
    awaitingGrading: attemptStats[0]?.awaitingGrading || 0,
  };

  return {
    exams: exams.map((exam) => {
      const shaped = shape(exam, {
        withAnswers: false,
        catalog: exam.catalogId ? catalogOf.get(String(exam.catalogId)) : null,
        category: exam.categoryId ? categoryOf.get(String(exam.categoryId)) : null,
        counts: countOf.get(String(exam._id)) || { total: 0, pending: 0 },
        assignedCount: assignedOf.get(String(exam._id)) || 0,
      });
      delete shaped.questions; // the list does not need full question payloads
      return shaped;
    }),
    summary,
    total,
    page,
  };
};

// GET /online-exams/:id   (with the correct answers: staff only)
exports.get = async (id) => {
  const exam = await OnlineExam.findById(id).lean();
  if (!exam) throw new AppError('No online exam found with that ID', 404);
  const [catalog, category, total, pending, assignedCount] = await Promise.all([
    exam.catalogId ? ServiceCatalog.findById(exam.catalogId).select('code nameAr nameEn').lean() : null,
    exam.categoryId ? ServiceCategory.findById(exam.categoryId).select('code nameAr nameEn').lean() : null,
    ExamAttempt.countDocuments({ examId: exam._id }),
    ExamAttempt.countDocuments({ examId: exam._id, status: 'submitted' }),
    ProviderServiceAccess.countDocuments({ 'assessment.onlineExamId': exam._id }),
  ]);
  return shape(exam, { catalog, category, counts: { total, pending }, assignedCount });
};

// GET /online-exams/:id/preview   what a provider sees before starting: no correct answers
exports.preview = async (id) => {
  const exam = await OnlineExam.findById(id).lean();
  if (!exam) throw new AppError('No online exam found with that ID', 404);
  const [catalog, category] = await Promise.all([
    exam.catalogId ? ServiceCatalog.findById(exam.catalogId).select('code nameAr nameEn').lean() : null,
    exam.categoryId ? ServiceCategory.findById(exam.categoryId).select('code nameAr nameEn').lean() : null,
  ]);
  return shape(exam, { withAnswers: false, catalog, category });
};

// POST /online-exams   (always a draft)
exports.create = async (ctx, data) => {
  await Promise.all([checkCatalog(data.catalogId), checkCategory(data.categoryId)]);
  const exam = new OnlineExam({
    ...data,
    questions: buildQuestions(data.questions || []),
    status: 'draft',
    createdBy: ctx.staff._id,
    updatedBy: ctx.staff._id,
  });
  await exam.save();
  await audit(ctx, 'online_exam.created', exam);
  return exports.get(exam._id);
};

// PATCH /online-exams/:id
exports.update = async (ctx, id, changes) => {
  const exam = await findExam(id);
  if (exam.status === 'archived') throw new AppError('An archived exam cannot be edited', 400);
  if (exam.status === 'published') {
    const locked = Object.keys(changes).filter((key) => LOCKED_AFTER_PUBLISH.includes(key));
    if (locked.length) {
      throw new AppError(`A published exam is locked: ${locked.join(', ')} cannot change (create a new exam instead)`, 400, {
        code: 'EXAM_LOCKED',
      });
    }
  }
  await Promise.all([
    changes.catalogId ? checkCatalog(changes.catalogId) : null,
    changes.categoryId ? checkCategory(changes.categoryId) : null,
  ]);
  const set = { ...changes, updatedBy: ctx.staff._id };
  if (changes.questions) set.questions = buildQuestions(changes.questions);
  exam.set(set);
  await exam.save();
  await audit(ctx, 'online_exam.updated', exam, { fields: Object.keys(changes) });
  return exports.get(exam._id);
};

// PATCH /online-exams/:id/publish   draft -> published (needs at least one question)
exports.publish = async (ctx, id) => {
  const exam = await findExam(id);
  if (exam.status !== 'draft') throw new AppError(`This exam is already ${exam.status}`, 400);
  if (!exam.questions.length) throw new AppError('Add at least one question before publishing', 400, { code: 'NO_QUESTIONS' });
  exam.status = 'published';
  exam.publishedAt = new Date();
  exam.updatedBy = ctx.staff._id;
  await exam.save();
  await audit(ctx, 'online_exam.published', exam, { questions: exam.questions.length });
  return exports.get(exam._id);
};

// PATCH /online-exams/:id/archive   no new assignment or attempt; finished attempts stay
exports.archive = async (ctx, id) => {
  const exam = await findExam(id);
  if (exam.status === 'archived') throw new AppError('This exam is already archived', 400);
  exam.status = 'archived';
  exam.updatedBy = ctx.staff._id;
  await exam.save();
  await audit(ctx, 'online_exam.archived', exam);
  return exports.get(exam._id);
};

// ---------- attempts ----------

const shapeAttempt = (attempt, { exam, provider, catalog, access } = {}) => ({
  id: attempt._id,
  examId: attempt.examId,
  serviceAccessId: attempt.serviceAccessId,
  applicationStatus: access ? ProviderServiceAccess.normalizeStatus(access.status) : null,
  attemptNumber: attempt.attemptNumber,
  status: attempt.status,
  startedAt: attempt.startedAt,
  expiresAt: attempt.expiresAt,
  submittedAt: attempt.submittedAt || null,
  isExpired: attempt.isExpired === true,
  gradedAt: attempt.gradedAt || null,
  resultsReleased: attempt.resultsReleased !== false,
  releasedAt: attempt.releasedAt || null,
  graderNotes: attempt.graderNotes || '',
  autoPoints: attempt.autoPoints ?? null,
  manualPoints: attempt.manualPoints ?? null,
  totalPoints: attempt.totalPoints ?? null,
  scorePercent: attempt.scorePercent ?? null,
  passed: attempt.passed,
  needsGrading: attempt.status === 'submitted' || (attempt.status === 'graded' && attempt.resultsReleased === false),
  exam: exam
    ? {
        id: exam._id,
        code: exam.code || null,
        title: exam.title,
        titleEn: exam.titleEn || exam.title || '',
        titleAr: exam.titleAr || '',
        passingScore: exam.passingScore,
        showResultsPolicy: exam.showResultsPolicy || 'immediate',
      }
    : null,
  provider: provider ? { id: provider._id, fullName: provider.fullName, photoUrl: provider.photoUrl || null } : null,
  service: catalog ? { id: catalog._id, code: catalog.code || null, nameAr: catalog.nameAr, nameEn: catalog.nameEn } : null,
});

// GET /online-exams/attempts?status=&mode=&examId=&serviceAccessId=&q=&page=&limit=
exports.attempts = async (query) => {
  const { page, limit, skip } = paginate(query);
  const filter = {};
  if (query.examId) filter.examId = query.examId;
  if (query.serviceAccessId) filter.serviceAccessId = query.serviceAccessId;

  if (query.mode === 'grading') {
    filter.$or = [{ status: 'submitted' }, { status: 'graded', resultsReleased: false }];
  } else if (query.mode === 'previous') {
    filter.status = query.status && query.status !== 'all' ? query.status : trusted({ $in: ['graded', 'expired'] });
  } else {
    const status = query.status || 'submitted';
    if (status !== 'all') filter.status = status;
  }

  if (query.q) {
    const pattern = new RegExp(escapeRegex(query.q), 'i');
    const [matchingProviders, matchingCatalogs, matchingExams] = await Promise.all([
      ProviderProfile.find({ fullName: pattern }).select('_id').lean(),
      ServiceCatalog.find({ $or: [{ nameAr: pattern }, { nameEn: pattern }, { code: pattern }] }).select('_id').lean(),
      OnlineExam.find({ $or: [{ title: pattern }, { titleEn: pattern }, { titleAr: pattern }, { code: pattern }] }).select('_id').lean(),
    ]);
    const matchingAccesses = matchingCatalogs.length
      ? await ProviderServiceAccess.find({ catalogId: trusted({ $in: matchingCatalogs.map((c) => c._id) }) }).select('_id').lean()
      : [];
    const orClauses = [];
    if (matchingProviders.length) orClauses.push({ providerId: trusted({ $in: matchingProviders.map((p) => p._id) }) });
    if (matchingAccesses.length) orClauses.push({ serviceAccessId: trusted({ $in: matchingAccesses.map((a) => a._id) }) });
    if (matchingExams.length) orClauses.push({ examId: trusted({ $in: matchingExams.map((e) => e._id) }) });
    if (/^[a-f\d]{24}$/i.test(query.q)) {
      const oid = new mongoose.Types.ObjectId(query.q);
      orClauses.push({ _id: oid }, { serviceAccessId: oid });
    }
    filter.$and = [...(filter.$and || []), { $or: orClauses.length ? orClauses : [{ _id: null }] }];
  }

  const sort = query.mode === 'grading' || query.status === 'submitted' ? { submittedAt: 1, _id: 1 } : { updatedAt: -1, _id: -1 };
  const [attempts, total, aggSummary] = await Promise.all([
    ExamAttempt.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    ExamAttempt.countDocuments(filter),
    ExamAttempt.aggregate([
      {
        $group: {
          _id: null,
          totalAttempts: { $sum: 1 },
          awaitingGrading: { $sum: { $cond: [{ $eq: ['$status', 'submitted'] }, 1, 0] } },
          pendingRelease: { $sum: { $cond: [{ $and: [{ $eq: ['$status', 'graded'] }, { $eq: ['$resultsReleased', false] }] }, 1, 0] } },
          graded: { $sum: { $cond: [{ $eq: ['$status', 'graded'] }, 1, 0] } },
          passed: { $sum: { $cond: [{ $eq: ['$passed', true] }, 1, 0] } },
          failed: { $sum: { $cond: [{ $eq: ['$passed', false] }, 1, 0] } },
          inProgress: { $sum: { $cond: [{ $eq: ['$status', 'in_progress'] }, 1, 0] } },
          expired: { $sum: { $cond: [{ $eq: ['$status', 'expired'] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const [exams, providers, accesses] = await Promise.all([
    OnlineExam.find({ _id: trusted({ $in: attempts.map((a) => a.examId) }) })
      .select('code title titleEn titleAr passingScore showResultsPolicy')
      .lean(),
    ProviderProfile.find({ _id: trusted({ $in: attempts.map((a) => a.providerId) }) }).select('fullName photoUrl').lean(),
    ProviderServiceAccess.find({ _id: trusted({ $in: attempts.map((a) => a.serviceAccessId) }) }).select('catalogId status').lean(),
  ]);
  const catalogs = await ServiceCatalog.find({ _id: trusted({ $in: accesses.map((a) => a.catalogId) }) }).select('code nameAr nameEn').lean();
  const map = (list) => new Map(list.map((doc) => [String(doc._id), doc]));
  const examOf = map(exams);
  const providerOf = map(providers);
  const accessOf = map(accesses);
  const catalogOf = map(catalogs);
  const s = aggSummary[0] || {};
  return {
    attempts: attempts.map((attempt) => {
      const access = accessOf.get(String(attempt.serviceAccessId));
      return shapeAttempt(attempt, {
        exam: examOf.get(String(attempt.examId)),
        provider: providerOf.get(String(attempt.providerId)),
        catalog: access ? catalogOf.get(String(access.catalogId)) : null,
        access,
      });
    }),
    summary: {
      totalAttempts: s.totalAttempts || 0,
      awaitingGrading: s.awaitingGrading || 0,
      pendingRelease: s.pendingRelease || 0,
      graded: s.graded || 0,
      passed: s.passed || 0,
      failed: s.failed || 0,
      inProgress: s.inProgress || 0,
      expired: s.expired || 0,
    },
    total,
    page,
  };
};

// GET /online-exams/attempts/:attemptId   the attempt with every question, the provider's answer and the right one
exports.attempt = async (attemptId) => {
  const attempt = await ExamAttempt.findById(attemptId).lean();
  if (!attempt) throw new AppError('No attempt found with that ID', 404);
  const [exam, provider, access] = await Promise.all([
    OnlineExam.findById(attempt.examId).lean(),
    ProviderProfile.findById(attempt.providerId).select('fullName photoUrl').lean(),
    ProviderServiceAccess.findById(attempt.serviceAccessId).select('catalogId status assessment').lean(),
  ]);
  const catalog = access ? await ServiceCatalog.findById(access.catalogId).select('code nameAr nameEn').lean() : null;
  const answerOf = new Map(attempt.answers.map((answer) => [String(answer.questionId), answer]));
  return {
    ...shapeAttempt(attempt, { exam, provider, catalog, access }),
    maxAttempts: access?.assessment?.maxAttempts || exam?.maxAttempts || 1,
    retakeCount: access?.assessment?.retakeCount || 0,
    questions: (exam?.questions || []).map((question) => {
      const answer = answerOf.get(String(question._id)) || null;
      return {
        ...shapeQuestion(question, { withAnswers: true }),
        answer: answer
          ? {
              optionId: answer.optionId || null,
              selectedOptionIds: answer.selectedOptionIds || [],
              boolValue: answer.boolValue ?? null,
              text: answer.text || '',
              isCorrect: answer.isCorrect,
              pointsAwarded: answer.pointsAwarded,
              maxPoints: answer.maxPoints ?? question.points,
              needsManualGrading: answer.needsManualGrading,
              feedback: answer.feedback || '',
            }
          : null,
      };
    }),
  };
};

// PATCH /online-exams/attempts/:attemptId/grade   { grades: [{ questionId, points, feedback? }], graderNotes?, draft?, releaseResult? }
exports.grade = async (ctx, attemptId, { grades, graderNotes, draft = false, releaseResult }) => {
  const attempt = await ExamAttempt.findById(attemptId);
  if (!attempt) throw new AppError('No attempt found with that ID', 404);
  if (attempt.status !== 'submitted') throw new AppError(`This attempt is ${attempt.status}: nothing to grade`, 400);
  const exam = await OnlineExam.findById(attempt.examId).lean();
  if (!exam) throw new AppError('The exam of this attempt no longer exists', 400);

  const gradeOf = new Map((grades || []).map((grade) => [String(grade.questionId), grade]));
  const answers = attempt.answers.map((answer) => (answer.toObject ? answer.toObject() : answer));
  const manual = answers.filter((answer) => answer.needsManualGrading);

  if (!draft) {
    const missing = manual.filter((answer) => !gradeOf.has(String(answer.questionId)) && answer.pointsAwarded === null);
    if (missing.length) {
      throw new AppError('Grade every manual question of this attempt', 400, {
        code: 'GRADES_MISSING',
        details: missing.map((answer) => String(answer.questionId)),
      });
    }
  }

  manual.forEach((answer) => {
    const grade = gradeOf.get(String(answer.questionId));
    if (!grade) return;
    if (grade.points > (answer.maxPoints || 0)) {
      throw new AppError(`points for question ${answer.questionId} are above its maximum (${answer.maxPoints})`, 400);
    }
    answer.pointsAwarded = grade.points;
    answer.isCorrect = grade.points > 0;
    if (grade.feedback !== undefined) answer.feedback = grade.feedback;
  });

  if (draft) {
    const partialManual = manual.reduce((sum, a) => sum + (a.pointsAwarded || 0), 0);
    const saved = await ExamAttempt.findOneAndUpdate(
      { _id: attempt._id, status: 'submitted' },
      {
        $set: {
          answers,
          manualPoints: partialManual,
          ...(graderNotes !== undefined ? { graderNotes } : {}),
        },
      },
      { returnDocument: 'after' }
    );
    if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
    return exports.attempt(attempt._id);
  }

  const manualPoints = manual.reduce((sum, answer) => sum + (answer.pointsAwarded || 0), 0);
  const autoPoints = attempt.autoPoints || 0;
  const totalPoints = autoPoints + manualPoints;
  const examTotal = totalOf(exam) || 1;
  const scorePercent = Math.round((totalPoints / examTotal) * 10000) / 100;
  const passed = scorePercent >= exam.passingScore;
  const shouldRelease = releaseResult !== undefined ? Boolean(releaseResult) : exam.showResultsPolicy !== 'after_review';

  const access = await ProviderServiceAccess.findById(attempt.serviceAccessId);
  const catalog = access ? await ServiceCatalog.findById(access.catalogId).select('code nameAr nameEn').lean() : null;
  const now = new Date();

  await inTransaction(async (session) => {
    const saved = await ExamAttempt.findOneAndUpdate(
      { _id: attempt._id, status: 'submitted' },
      {
        $set: {
          answers,
          manualPoints,
          totalPoints,
          scorePercent,
          passed,
          status: 'graded',
          gradedAt: now,
          gradedBy: ctx.staff._id,
          ...(graderNotes !== undefined ? { graderNotes } : {}),
          resultsReleased: shouldRelease,
          ...(shouldRelease ? { releasedAt: now, releasedBy: ctx.staff._id } : {}),
        },
      },
      { returnDocument: 'after', session }
    );
    if (!saved) throw new AppError(CHANGED_MEANWHILE, 409);
    if (shouldRelease && access && ['assessment_in_progress', 'assessment_scheduled'].includes(access.status)) {
      const moved = await ProviderServiceAccess.findOneAndUpdate(
        { _id: access._id, status: access.status },
        {
          $set: {
            status: passed ? 'passed' : 'failed',
            'assessment.status': 'completed',
            'assessment.result': passed ? 'passed' : 'failed',
            'assessment.scorePercent': scorePercent,
          },
          $push: {
            history: {
              status: passed ? 'passed' : 'failed',
              at: now,
              actor: 'admin',
              by: ctx.staff._id,
              note: `online exam graded: ${scorePercent}%`,
            },
          },
        },
        { returnDocument: 'after', session }
      );
      if (!moved) throw new AppError(CHANGED_MEANWHILE, 409);
    }
  });

  await auditService.record(ctx, 'exam_attempt.graded', {
    target: attempt._id,
    targetModel: 'ExamAttempt',
    meta: { examId: exam._id, scorePercent, passed, resultsReleased: shouldRelease },
  });
  if (shouldRelease && access) {
    await notifyProvider(access.providerId, 'assessment_result', {
      variant: passed ? 'exam_passed' : 'exam_failed',
      entityType: 'online_exam',
      entityId: attempt._id,
      eventKey: eventKey('assessment_result', attempt._id, now),
      vars: { serviceName: catalog?.nameAr, serviceNameEn: catalog?.nameEn },
    });
  }
  return exports.attempt(attempt._id);
};

// PATCH /online-exams/attempts/:attemptId/release   releases graded results held under 'after_review' policy
exports.releaseAttempt = async (ctx, attemptId) => {
  const attempt = await ExamAttempt.findById(attemptId);
  if (!attempt) throw new AppError('No attempt found with that ID', 404);
  if (attempt.status !== 'graded') throw new AppError('Only a graded attempt can have results released', 400);
  if (attempt.resultsReleased !== false) return exports.attempt(attempt._id);

  const access = await ProviderServiceAccess.findById(attempt.serviceAccessId);
  const catalog = access ? await ServiceCatalog.findById(access.catalogId).select('code nameAr nameEn').lean() : null;
  const now = new Date();
  const passed = Boolean(attempt.passed);
  const scorePercent = attempt.scorePercent ?? 0;

  await inTransaction(async (session) => {
    const released = await ExamAttempt.findOneAndUpdate(
      { _id: attempt._id, status: 'graded', resultsReleased: false },
      { $set: { resultsReleased: true, releasedAt: now, releasedBy: ctx.staff._id } },
      { returnDocument: 'after', session }
    );
    if (!released) throw new AppError(CHANGED_MEANWHILE, 409);
    if (access && ['assessment_in_progress', 'assessment_scheduled'].includes(access.status)) {
      await ProviderServiceAccess.findOneAndUpdate(
        { _id: access._id, status: access.status },
        {
          $set: {
            status: passed ? 'passed' : 'failed',
            'assessment.status': 'completed',
            'assessment.result': passed ? 'passed' : 'failed',
            'assessment.scorePercent': scorePercent,
          },
          $push: {
            history: {
              status: passed ? 'passed' : 'failed',
              at: now,
              actor: 'admin',
              by: ctx.staff._id,
              note: `online exam results released: ${scorePercent}%`,
            },
          },
        },
        { session }
      );
    }
  });

  await auditService.record(ctx, 'exam_attempt.released', {
    target: attempt._id,
    targetModel: 'ExamAttempt',
    meta: { examId: attempt.examId, scorePercent, passed },
  });
  if (access) {
    await notifyProvider(access.providerId, 'assessment_result', {
      variant: passed ? 'exam_passed' : 'exam_failed',
      entityType: 'online_exam',
      entityId: attempt._id,
      eventKey: eventKey('assessment_result_release', attempt._id, now),
      vars: { serviceName: catalog?.nameAr, serviceNameEn: catalog?.nameEn },
    });
  }
  return exports.attempt(attempt._id);
};
