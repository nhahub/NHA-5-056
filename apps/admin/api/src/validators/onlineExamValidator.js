// Request checks for /online-exams (v3 exam builder). readExamBody is shared by POST and PATCH. Questions come from
// the builder as a full list: { id?, type, text, options: [{ id?, text }], correctOptionIndex, correctBoolean, points }.
// The service turns correctOptionIndex into the option id (answers never leave the Admin API).
const AppError = require('../utils/appError');
const pick = require('../utils/pick');
const { isId } = require('../utils/objectId');
const { validate, readSearch } = require('./common');
const f = require('./fields');
const { QUESTION_TYPES, SHOW_RESULTS_POLICIES } = require('../constants');

const EDITABLE = [
  'title',
  'titleEn',
  'titleAr',
  'descriptionEn',
  'descriptionAr',
  'categoryId',
  'catalogId',
  'instructions',
  'instructionsEn',
  'instructionsAr',
  'durationMinutes',
  'passingScore',
  'maxAttempts',
  'randomizeQuestions',
  'randomizeAnswers',
  'showResultsPolicy',
  'showCorrectAnswersAfterGrading',
  'timezone',
  'startAt',
  'endAt',
  'questions',
];

const readQuestion = (raw, index) => {
  const at = `questions[${index}]`;
  if (!raw || typeof raw !== 'object') f.fail(`${at} must be an object`);
  const rawText = (raw.text || raw.textEn || raw.textAr || '').trim();
  if (rawText.length < 3 || rawText.length > 2000) {
    f.fail(`${at}.text must be 3 to 2000 characters`);
  }
  const question = {
    type: f.oneOf(raw.type, `${at}.type`, QUESTION_TYPES),
    text: rawText,
    textEn: raw.textEn === undefined ? undefined : f.optionalText(raw.textEn, `${at}.textEn`, 2000),
    textAr: raw.textAr === undefined ? undefined : f.optionalText(raw.textAr, `${at}.textAr`, 2000),
    explanationEn: raw.explanationEn === undefined ? undefined : f.optionalText(raw.explanationEn, `${at}.explanationEn`, 1000),
    explanationAr: raw.explanationAr === undefined ? undefined : f.optionalText(raw.explanationAr, `${at}.explanationAr`, 1000),
    isRequired: raw.isRequired === undefined ? true : f.bool(raw.isRequired, `${at}.isRequired`),
    points: f.int(raw.points ?? 1, `${at}.points`, 1, 100),
    order: index,
  };
  if (raw.id !== undefined && raw.id !== null && raw.id !== '') question.id = f.id(raw.id, `${at}.id`);
  if (raw.bankQuestionId !== undefined && raw.bankQuestionId !== null && raw.bankQuestionId !== '') {
    question.bankQuestionId = f.id(raw.bankQuestionId, `${at}.bankQuestionId`);
  }
  if (question.type === 'mcq' || question.type === 'multi_select') {
    if (!Array.isArray(raw.options) || raw.options.length < 2 || raw.options.length > 6) f.fail(`${at}.options must have 2 to 6 options`);
    question.options = raw.options.map((option, i) => {
      const item = typeof option === 'string' ? { text: option } : option || {};
      const optText = (item.text || item.textEn || item.textAr || '').trim();
      if (optText.length < 1 || optText.length > 300) f.fail(`${at}.options[${i}].text must be 1 to 300 characters`);
      const clean = {
        text: optText,
        ...(item.textEn !== undefined ? { textEn: f.optionalText(item.textEn, `${at}.options[${i}].textEn`, 300) } : {}),
        ...(item.textAr !== undefined ? { textAr: f.optionalText(item.textAr, `${at}.options[${i}].textAr`, 300) } : {}),
      };
      if (item.id !== undefined && item.id !== null && item.id !== '' && isId(item.id)) clean.id = item.id;
      return clean;
    });
    if (question.type === 'mcq') {
      question.correctOptionIndex = f.int(raw.correctOptionIndex, `${at}.correctOptionIndex`, 0, question.options.length - 1);
    } else {
      if (!Array.isArray(raw.correctOptionIndices) || raw.correctOptionIndices.length < 1) {
        f.fail(`${at}.correctOptionIndices must select at least one correct option`);
      }
      const unique = [...new Set(raw.correctOptionIndices.map((idx, i) => f.int(idx, `${at}.correctOptionIndices[${i}]`, 0, question.options.length - 1)))];
      question.correctOptionIndices = unique;
    }
  } else if (question.type === 'true_false') {
    question.correctBoolean = f.bool(raw.correctBoolean, `${at}.correctBoolean`);
  }
  return question;
};

const readExamBody = (body, { partial }) => {
  const input = pick(body, ...EDITABLE);
  const out = {};
  const has = (key) => input[key] !== undefined;
  const required = (key) => !partial || has(key);

  const hasAnyTitle = has('title') || has('titleEn') || has('titleAr');
  if (!partial || hasAnyTitle) {
    const resolvedTitle = (input.title || input.titleEn || input.titleAr || '').trim();
    if (resolvedTitle.length < 3 || resolvedTitle.length > 150) f.fail('title must be 3 to 150 characters');
    out.title = resolvedTitle;
  }
  if (has('titleEn')) out.titleEn = f.optionalText(input.titleEn, 'titleEn', 150);
  if (has('titleAr')) out.titleAr = f.optionalText(input.titleAr, 'titleAr', 150);
  if (has('descriptionEn')) out.descriptionEn = f.optionalText(input.descriptionEn, 'descriptionEn', 1500);
  if (has('descriptionAr')) out.descriptionAr = f.optionalText(input.descriptionAr, 'descriptionAr', 1500);
  if (has('categoryId')) out.categoryId = f.optionalId(input.categoryId, 'categoryId');
  if (has('catalogId')) out.catalogId = f.optionalId(input.catalogId, 'catalogId');
  if (has('instructions') || has('instructionsEn') || has('instructionsAr')) {
    if (has('instructionsEn')) out.instructionsEn = f.optionalText(input.instructionsEn, 'instructionsEn', 3000);
    if (has('instructionsAr')) out.instructionsAr = f.optionalText(input.instructionsAr, 'instructionsAr', 3000);
    out.instructions = f.optionalText(input.instructions ?? (out.instructionsEn || out.instructionsAr || ''), 'instructions', 3000);
  }
  if (required('durationMinutes')) out.durationMinutes = f.int(input.durationMinutes, 'durationMinutes', 5, 300);
  if (required('passingScore')) out.passingScore = f.int(input.passingScore, 'passingScore', 1, 100);
  if (has('maxAttempts')) out.maxAttempts = f.int(input.maxAttempts, 'maxAttempts', 1, 10);
  if (has('randomizeQuestions')) out.randomizeQuestions = f.bool(input.randomizeQuestions, 'randomizeQuestions');
  if (has('randomizeAnswers')) out.randomizeAnswers = f.bool(input.randomizeAnswers, 'randomizeAnswers');
  if (has('showResultsPolicy')) out.showResultsPolicy = f.oneOf(input.showResultsPolicy, 'showResultsPolicy', SHOW_RESULTS_POLICIES);
  if (has('showCorrectAnswersAfterGrading')) {
    out.showCorrectAnswersAfterGrading = f.bool(input.showCorrectAnswersAfterGrading, 'showCorrectAnswersAfterGrading');
  }
  if (has('timezone')) out.timezone = f.optionalText(input.timezone, 'timezone', 60) || 'Africa/Cairo';
  if (has('startAt')) out.startAt = f.date(input.startAt, 'startAt');
  if (has('endAt')) out.endAt = f.date(input.endAt, 'endAt');
  if (has('questions')) {
    if (!Array.isArray(input.questions) || input.questions.length > 100) f.fail('questions must be a list of up to 100 questions');
    out.questions = input.questions.map(readQuestion);
  }
  return out;
};

// GET /online-exams?status=&catalogId=&categoryId=&sortBy=&sortOrder=&q=&page=&limit=
exports.list = validate((req) => {
  const { status, catalogId, categoryId, sortBy, sortOrder } = req.query;
  if (status !== undefined && !['all', 'draft', 'published', 'archived'].includes(status)) {
    throw new AppError('status must be all, draft, published or archived', 400);
  }
  if (catalogId !== undefined && catalogId !== '' && !isId(catalogId)) throw new AppError('catalogId must be a valid id', 400);
  if (categoryId !== undefined && categoryId !== '' && !isId(categoryId)) throw new AppError('categoryId must be a valid id', 400);
  if (sortBy !== undefined && !['updatedAt', 'createdAt', 'title'].includes(sortBy)) {
    throw new AppError('sortBy must be updatedAt, createdAt or title', 400);
  }
  if (sortOrder !== undefined && !['asc', 'desc'].includes(sortOrder)) throw new AppError('sortOrder must be asc or desc', 400);
  req.query.q = readSearch(req.query.q);
});

exports.create = validate((req) => {
  req.body = readExamBody(req.body, { partial: false });
});

exports.update = validate((req) => {
  const clean = readExamBody(req.body, { partial: true });
  if (!Object.keys(clean).length) throw new AppError(`Send at least one of: ${EDITABLE.join(', ')}`, 400);
  req.body = clean;
});

// GET /online-exams/attempts?status=submitted|graded|in_progress|expired|all&mode=&examId=&serviceAccessId=&q=&page=&limit=
exports.attempts = validate((req) => {
  const { status, examId, serviceAccessId, mode } = req.query;
  if (status !== undefined && !['all', 'in_progress', 'submitted', 'graded', 'expired'].includes(status)) {
    throw new AppError('status must be all, in_progress, submitted, graded or expired', 400);
  }
  if (mode !== undefined && !['grading', 'previous', 'all'].includes(mode)) {
    throw new AppError('mode must be grading, previous or all', 400);
  }
  if (examId !== undefined && examId !== '' && !isId(examId)) throw new AppError('examId must be a valid id', 400);
  if (serviceAccessId !== undefined && serviceAccessId !== '' && !isId(serviceAccessId)) {
    throw new AppError('serviceAccessId must be a valid id', 400);
  }
  req.query.q = readSearch(req.query.q);
});

// PATCH /online-exams/attempts/:attemptId/grade   { grades: [{ questionId, points, feedback? }], graderNotes?, draft?, releaseResult? }
exports.grade = validate((req) => {
  const body = req.body || {};
  const draft = body.draft === undefined ? false : f.bool(body.draft, 'draft');
  const grades = body.grades || [];
  if (!Array.isArray(grades)) f.fail('grades must be a list');
  if (!draft && (grades.length < 1 || grades.length > 100)) f.fail('grades must be a list of 1 to 100 items');
  req.body = {
    draft,
    releaseResult: body.releaseResult === undefined ? undefined : f.bool(body.releaseResult, 'releaseResult'),
    graderNotes: body.graderNotes === undefined ? undefined : f.optionalText(body.graderNotes, 'graderNotes', 2000),
    grades: grades.map((grade, index) => ({
      questionId: f.id(grade?.questionId, `grades[${index}].questionId`),
      points: f.int(grade?.points, `grades[${index}].points`, 0, 100),
      feedback: grade?.feedback === undefined ? undefined : f.optionalText(grade.feedback, `grades[${index}].feedback`, 1000),
    })),
  };
});

// Question Bank validators
exports.bankList = validate((req) => {
  const { categoryId, type, isActive } = req.query;
  if (categoryId !== undefined && categoryId !== '' && !isId(categoryId)) throw new AppError('categoryId must be a valid id', 400);
  if (type !== undefined && type !== '' && !QUESTION_TYPES.includes(type)) {
    throw new AppError(`type must be one of: ${QUESTION_TYPES.join(', ')}`, 400);
  }
  if (isActive !== undefined && !['true', 'false', 'all'].includes(isActive)) {
    throw new AppError('isActive must be true, false or all', 400);
  }
  req.query.q = readSearch(req.query.q);
});

const readTags = (tags) => {
  if (tags === undefined) return [];
  return f.list(tags, 'tags', { maxItems: 10, maxLength: 40 }).map((t) => t.toLowerCase());
};

exports.bankCreate = validate((req) => {
  const body = req.body || {};
  const q = readQuestion(body, 0);
  req.body = {
    ...q,
    categoryId: body.categoryId === undefined ? undefined : f.optionalId(body.categoryId, 'categoryId'),
    tags: readTags(body.tags),
  };
});

exports.bankUpdate = validate((req) => {
  const body = req.body || {};
  const out = {};
  if (body.type !== undefined || body.text !== undefined || body.textEn !== undefined || body.textAr !== undefined || body.options !== undefined || body.correctBoolean !== undefined || body.points !== undefined) {
    Object.assign(out, readQuestion({ type: body.type, ...body }, 0));
  }
  if (body.categoryId !== undefined) out.categoryId = f.optionalId(body.categoryId, 'categoryId');
  if (body.tags !== undefined) out.tags = readTags(body.tags);
  if (!Object.keys(out).length) f.fail('Send fields to update');
  req.body = out;
});
