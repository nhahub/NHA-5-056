// Online exams, provider side (v3). Everything that matters is enforced HERE, never in the browser:
//   * only the provider of the application, only while it waits for its online exam, only inside the window
//   * the duration is the server's: expiresAt is fixed when the attempt starts; a late submit keeps only what was
//     saved before expiresAt (plus a short network grace)
//   * the number of attempts (the application's limit, else the exam's)
//   * one attempt in progress at a time (a unique index too), and a submitted attempt can never change
//   * the correct answers never leave this file; multiple choice / true-false are graded on submit, short answers
//     wait for the admin. The result decides the application: passed / failed (the admin gives the final approval).
const ServiceAccess = require("../models/ServiceAccess");
const ProviderProfile = require("../models/ProviderProfile");
const ServiceCatalog = require("../models/ServiceCatalog");
const OnlineExam = require("../models/OnlineExam");
const ExamAttempt = require("../models/ExamAttempt");
const { httpError, isObjectId } = require("../utils/httpError");
const { providerOfUser } = require("./providerEligibility.service");
const { sendNotification } = require("./notification.service");

const GRACE_MS = 15 * 1000;
const WAITING = ["assessment_scheduled", "assessment_in_progress", "in_assessment"];

// ---------- helpers ----------

const shuffleList = (arr) => {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

const sortedQuestions = (exam) => [...(exam.questions || [])].sort((a, b) => (a.order || 0) - (b.order || 0));
const totalPointsOf = (exam) => (exam.questions || []).reduce((sum, q) => sum + (q.points || 0), 0);

const orderedQuestionsForAttempt = (exam, attempt) => {
  const base = sortedQuestions(exam);
  if (!attempt?.questionOrder?.length) return base;
  const byId = new Map(base.map((q) => [String(q._id), q]));
  const ordered = attempt.questionOrder.map((id) => byId.get(String(id))).filter(Boolean);
  const seen = new Set(ordered.map((q) => String(q._id)));
  base.forEach((q) => {
    if (!seen.has(String(q._id))) ordered.push(q);
  });
  return ordered;
};

const orderedOptionsForAttempt = (question, attempt) => {
  const opts = question.options || [];
  if (!attempt?.optionOrders?.length) return opts;
  const entry = attempt.optionOrders.find((o) => String(o.questionId) === String(question._id));
  if (!entry?.optionIds?.length) return opts;
  const byId = new Map(opts.map((o) => [String(o._id), o]));
  const ordered = entry.optionIds.map((id) => byId.get(String(id))).filter(Boolean);
  const seen = new Set(ordered.map((o) => String(o._id)));
  opts.forEach((o) => {
    if (!seen.has(String(o._id))) ordered.push(o);
  });
  return ordered;
};

const shapeQuestionForProvider = (question, attempt = null) => ({
  id: question._id,
  type: question.type,
  text: question.text,
  textEn: question.textEn || question.text || "",
  textAr: question.textAr || "",
  isRequired: question.isRequired !== false,
  points: question.points,
  options:
    question.type === "mcq" || question.type === "multi_select"
      ? orderedOptionsForAttempt(question, attempt).map((o) => ({
          id: o._id,
          text: o.text,
          textEn: o.textEn || o.text || "",
          textAr: o.textAr || ""
        }))
      : undefined
});

const loadAccess = async (user, applicationId) => {
  if (!isObjectId(applicationId)) throw httpError(404, "Application not found.", "NOT_FOUND");
  const provider = await providerOfUser(user._id);
  const access = await ServiceAccess.findOne({ _id: applicationId, providerId: provider._id }).lean();
  if (!access) throw httpError(404, "Application not found.", "NOT_FOUND");
  return { provider, access };
};

const loadExamOf = async (access) => {
  const examId = access.assessment?.onlineExamId;
  if (!examId || access.assessment?.type !== "online") throw httpError(400, "No online exam is assigned to this application.", "NO_EXAM");
  const exam = await OnlineExam.findById(examId).lean();
  if (!exam) throw httpError(400, "The exam of this application no longer exists.", "NO_EXAM");
  return exam;
};

const maxAttemptsOf = (access, exam) => access.assessment?.maxAttempts || exam.maxAttempts || 1;

// The window in which an attempt may START (the exam's and the application's, both when set)
const windowOf = (access, exam) => {
  const starts = [exam.startAt, access.assessment?.availableFrom].filter(Boolean).map((d) => new Date(d).getTime());
  const ends = [exam.endAt, access.assessment?.availableUntil].filter(Boolean).map((d) => new Date(d).getTime());
  return { from: starts.length ? new Date(Math.max(...starts)) : null, until: ends.length ? new Date(Math.min(...ends)) : null };
};

// Grades the objective questions; short answers and essays wait for the admin (an empty one scores 0 right away)
const grade = (exam, savedAnswers) => {
  const answerOf = new Map((savedAnswers || []).map((a) => [String(a.questionId), a]));
  let autoPoints = 0;
  let pendingManual = 0;
  const answers = sortedQuestions(exam).map((question) => {
    const saved = answerOf.get(String(question._id)) || {};
    const base = {
      questionId: question._id,
      maxPoints: question.points,
      optionId: saved.optionId,
      selectedOptionIds: saved.selectedOptionIds,
      boolValue: saved.boolValue,
      text: saved.text
    };
    if (question.type === "mcq") {
      const isCorrect = !!saved.optionId && String(saved.optionId) === String(question.correctOptionId);
      if (isCorrect) autoPoints += question.points;
      return { ...base, isCorrect, pointsAwarded: isCorrect ? question.points : 0, needsManualGrading: false };
    }
    if (question.type === "multi_select") {
      const selected = new Set((saved.selectedOptionIds || []).map(String));
      const expected = new Set((question.correctOptionIds || []).map(String));
      const isCorrect = expected.size > 0 && selected.size === expected.size && [...expected].every((id) => selected.has(id));
      if (isCorrect) autoPoints += question.points;
      return { ...base, isCorrect, pointsAwarded: isCorrect ? question.points : 0, needsManualGrading: false };
    }
    if (question.type === "true_false") {
      const isCorrect = typeof saved.boolValue === "boolean" && saved.boolValue === question.correctBoolean;
      if (isCorrect) autoPoints += question.points;
      return { ...base, isCorrect, pointsAwarded: isCorrect ? question.points : 0, needsManualGrading: false };
    }
    if (!saved.text || !String(saved.text).trim()) {
      return { ...base, isCorrect: false, pointsAwarded: 0, needsManualGrading: false };
    }
    pendingManual += 1;
    return { ...base, isCorrect: null, pointsAwarded: null, needsManualGrading: true };
  });
  return { answers, autoPoints, pendingManual };
};

// Finishes an attempt (submit, or expired): conditional, so a second submit can never change anything
const finalize = async (attempt, exam, access, { expired = false } = {}) => {
  const { answers, autoPoints, pendingManual } = grade(exam, attempt.answers);
  const total = totalPointsOf(exam) || 1;
  const shouldRelease = exam.showResultsPolicy !== "after_review";
  const set = {
    answers,
    autoPoints,
    isExpired: Boolean(expired),
    submittedAt: expired ? attempt.expiresAt : new Date(),
    resultsReleased: shouldRelease
  };
  let passed = null;
  let scorePercent = null;
  const now = new Date();
  if (pendingManual === 0) {
    scorePercent = Math.round((autoPoints / total) * 10000) / 100;
    passed = scorePercent >= exam.passingScore;
    Object.assign(set, {
      status: "graded",
      totalPoints: autoPoints,
      manualPoints: 0,
      scorePercent,
      passed,
      gradedAt: now,
      ...(shouldRelease ? { releasedAt: now } : {})
    });
  } else {
    set.status = "submitted"; // waiting for the admin to grade manual questions
  }
  const saved = await ExamAttempt.findOneAndUpdate({ _id: attempt._id, status: "in_progress" }, { $set: set }, { returnDocument: "after" });
  if (!saved) return ExamAttempt.findById(attempt._id).lean(); // someone (or the other tab) finished it first

  if (saved.status === "graded" && shouldRelease) {
    const result = passed ? "passed" : "failed";
    await ServiceAccess.updateOne(
      { _id: access._id, status: { $in: WAITING } },
      {
        $set: { status: result, "assessment.status": "completed", "assessment.result": result, "assessment.scorePercent": scorePercent },
        $push: { history: { status: result, at: now, actor: "system", note: `online exam: ${scorePercent}%` } }
      }
    );
    const catalog = await ServiceCatalog.findById(access.catalogId).select("nameAr nameEn").lean();
    const userId = access.providerUserId || (await ProviderProfile.findById(access.providerId).select("userId").lean())?.userId;
    await sendNotification({
      userId,
      role: "provider",
      type: "assessment_result",
      title: passed ? "تم اجتياز الامتحان" : "لم يتم اجتياز الامتحان",
      body: passed
        ? `نجحت في امتحان «${catalog?.nameAr || ""}» بنسبة ${scorePercent}%. الطلب مستني الموافقة النهائية.`
        : `نتيجتك في امتحان «${catalog?.nameAr || ""}» ${scorePercent}%. فريقنا هيراجع الطلب ويبلغك.`,
      titleEn: passed ? "Exam Passed" : "Exam Not Passed",
      bodyEn: passed
        ? `You passed the online exam for "${catalog?.nameEn || catalog?.nameAr || ""}" (${scorePercent}%). Your application is awaiting final approval.`
        : `You scored ${scorePercent}% on the online exam for "${catalog?.nameEn || catalog?.nameAr || ""}". Our team will review next steps.`,
      referenceType: "application",
      referenceId: access._id
    });
  }
  return saved.toObject ? saved.toObject() : saved;
};

// An in-progress attempt past its time is finished with what was saved
const settleIfExpired = async (attempt, exam, access) => {
  if (attempt.status === "in_progress" && Date.now() > new Date(attempt.expiresAt).getTime() + GRACE_MS) {
    return finalize(attempt, exam, access, { expired: true });
  }
  return attempt;
};

const shapeAttemptSummary = (attempt) => {
  const released = attempt.status === "graded" && attempt.resultsReleased !== false;
  return {
    id: attempt._id,
    attemptNumber: attempt.attemptNumber,
    status: attempt.status,
    isExpired: attempt.isExpired === true,
    resultsReleased: attempt.resultsReleased !== false,
    startedAt: attempt.startedAt,
    expiresAt: attempt.expiresAt,
    submittedAt: attempt.submittedAt || null,
    scorePercent: released ? attempt.scorePercent ?? null : null,
    passed: released ? attempt.passed : null,
    awaitingManualGrading: attempt.status === "submitted" || (attempt.status === "graded" && attempt.resultsReleased === false)
  };
};

// What the provider can do now with the exam of this application
const examStateOf = (access, exam, attempts) => {
  const now = Date.now();
  const { from, until } = windowOf(access, exam);
  const used = attempts.length;
  const max = maxAttemptsOf(access, exam);
  const open = attempts.find((a) => a.status === "in_progress");
  if (open) return "in_progress";
  if (attempts.some((a) => a.status === "submitted" || (a.status === "graded" && a.resultsReleased === false))) {
    return "awaiting_grading";
  }
  if (access.status === "passed" || access.assessment?.result === "passed") return "passed";
  if (access.status === "approved") return "passed";
  if (!WAITING.includes(access.status)) return access.status === "failed" ? "failed" : "closed";
  if (exam.status !== "published") return "closed";
  if (from && now < from.getTime()) return "not_yet";
  if (until && now > until.getTime()) return "closed";
  if (used >= max) return "no_attempts_left";
  return "available";
};

const shapeExamCard = (access, exam, attempts, catalog) => {
  const { from, until } = windowOf(access, exam);
  const max = maxAttemptsOf(access, exam);
  return {
    applicationId: access._id,
    applicationStatus: access.status,
    service: catalog ? { id: catalog._id, code: catalog.code || null, nameAr: catalog.nameAr, nameEn: catalog.nameEn } : null,
    exam: {
      id: exam._id,
      code: exam.code || null,
      title: exam.title,
      titleEn: exam.titleEn || exam.title || "",
      titleAr: exam.titleAr || "",
      descriptionEn: exam.descriptionEn || null,
      descriptionAr: exam.descriptionAr || null,
      instructions: exam.instructions || null,
      instructionsEn: exam.instructionsEn || exam.instructions || null,
      instructionsAr: exam.instructionsAr || null,
      durationMinutes: exam.durationMinutes,
      passingScore: exam.passingScore,
      showResultsPolicy: exam.showResultsPolicy || "immediate",
      timezone: access.assessment?.scheduledTimezone || exam.timezone || "Africa/Cairo",
      assignmentNote: access.assessment?.assignmentNote || null,
      questionsCount: (exam.questions || []).length,
      totalPoints: totalPointsOf(exam)
    },
    availableFrom: from,
    availableUntil: until,
    maxAttempts: max,
    attemptsUsed: attempts.length,
    attemptsLeft: Math.max(max - attempts.length, 0),
    retakeCount: access.assessment?.retakeCount || 0,
    state: examStateOf(access, exam, attempts),
    attempts: attempts.map(shapeAttemptSummary)
  };
};

// ---------- reads ----------

// GET /api/provider/online-exams   every application assessed by an online exam
const listMyExams = async (user) => {
  const provider = await providerOfUser(user._id);
  const accesses = await ServiceAccess.find({ providerId: provider._id, "assessment.type": "online", "assessment.onlineExamId": { $ne: null } }).lean();
  if (!accesses.length) return [];
  const [exams, attempts, catalogs] = await Promise.all([
    OnlineExam.find({ _id: { $in: accesses.map((a) => a.assessment.onlineExamId) } }).lean(),
    ExamAttempt.find({ serviceAccessId: { $in: accesses.map((a) => a._id) } }).sort({ attemptNumber: 1 }).lean(),
    ServiceCatalog.find({ _id: { $in: accesses.map((a) => a.catalogId) } }).select("nameAr nameEn").lean()
  ]);
  const examOf = new Map(exams.map((e) => [String(e._id), e]));
  const catalogOf = new Map(catalogs.map((c) => [String(c._id), c]));
  const cards = [];
  for (const access of accesses) {
    const exam = examOf.get(String(access.assessment.onlineExamId));
    if (!exam) continue;
    let mine = attempts.filter((a) => String(a.serviceAccessId) === String(access._id));
    const open = mine.find((a) => a.status === "in_progress");
    if (open) {
      const settled = await settleIfExpired(open, exam, access);
      mine = mine.map((a) => (String(a._id) === String(settled._id) ? settled : a));
    }
    cards.push(shapeExamCard(access, exam, mine, catalogOf.get(String(access.catalogId))));
  }
  return cards;
};

// GET /api/provider/online-exams/:applicationId
const getMyExam = async (user, applicationId) => {
  const { access } = await loadAccess(user, applicationId);
  const exam = await loadExamOf(access);
  let attempts = await ExamAttempt.find({ serviceAccessId: access._id }).sort({ attemptNumber: 1 }).lean();
  const open = attempts.find((a) => a.status === "in_progress");
  if (open) {
    const settled = await settleIfExpired(open, exam, access);
    attempts = attempts.map((a) => (String(a._id) === String(settled._id) ? settled : a));
  }
  const catalog = await ServiceCatalog.findById(access.catalogId).select("nameAr nameEn").lean();
  return shapeExamCard(access, exam, attempts, catalog);
};

// The running attempt as the exam screen needs it: questions WITHOUT answers, persisted random order, saved answers, server clock
const attemptPayload = (attempt, exam) => ({
  attemptId: attempt._id,
  attemptNumber: attempt.attemptNumber,
  status: attempt.status,
  startedAt: attempt.startedAt,
  expiresAt: attempt.expiresAt,
  serverNow: new Date(),
  exam: {
    id: exam._id,
    code: exam.code || null,
    title: exam.title,
    titleEn: exam.titleEn || exam.title || "",
    titleAr: exam.titleAr || "",
    descriptionEn: exam.descriptionEn || null,
    descriptionAr: exam.descriptionAr || null,
    instructions: exam.instructions || null,
    instructionsEn: exam.instructionsEn || exam.instructions || null,
    instructionsAr: exam.instructionsAr || null,
    durationMinutes: exam.durationMinutes,
    passingScore: exam.passingScore,
    showResultsPolicy: exam.showResultsPolicy || "immediate"
  },
  questions: orderedQuestionsForAttempt(exam, attempt).map((q) => shapeQuestionForProvider(q, attempt)),
  answers: (attempt.answers || []).map((a) => ({
    questionId: a.questionId,
    optionId: a.optionId || null,
    selectedOptionIds: a.selectedOptionIds || [],
    boolValue: a.boolValue ?? null,
    text: a.text || ""
  }))
});

// ---------- writes ----------

// POST /api/provider/online-exams/:applicationId/start   (or resume the attempt in progress)
const startAttempt = async (user, applicationId) => {
  const { provider, access } = await loadAccess(user, applicationId);
  const exam = await loadExamOf(access);
  const attempts = await ExamAttempt.find({ serviceAccessId: access._id }).sort({ attemptNumber: 1 }).lean();

  const open = attempts.find((a) => a.status === "in_progress");
  if (open) {
    const settled = await settleIfExpired(open, exam, access);
    if (settled.status === "in_progress") return attemptPayload(settled, exam); // resume
    throw httpError(400, "The time of this attempt is over.", "ATTEMPT_EXPIRED");
  }
  const state = examStateOf(access, exam, attempts);
  const messages = {
    not_yet: ["The exam is not open yet.", "EXAM_NOT_OPEN"],
    closed: ["The exam is closed.", "EXAM_CLOSED"],
    no_attempts_left: ["You used all your attempts.", "NO_ATTEMPTS_LEFT"],
    awaiting_grading: ["Your last attempt is waiting for grading or result release.", "AWAITING_GRADING"],
    passed: ["You already passed this exam.", "ALREADY_PASSED"],
    failed: ["This exam is finished.", "EXAM_CLOSED"]
  };
  if (state !== "available") {
    const [message, code] = messages[state] || ["You cannot start this exam now.", "EXAM_CLOSED"];
    throw httpError(400, message, code);
  }

  const now = new Date();
  const { until } = windowOf(access, exam);
  let expires = now.getTime() + exam.durationMinutes * 60 * 1000;
  if (until) expires = Math.min(expires, until.getTime());

  const baseQuestions = sortedQuestions(exam);
  const questionOrder = exam.randomizeQuestions ? shuffleList(baseQuestions.map((q) => q._id)) : baseQuestions.map((q) => q._id);
  const optionOrders = exam.randomizeAnswers
    ? baseQuestions
        .filter((q) => q.type === "mcq" || q.type === "multi_select")
        .map((q) => ({ questionId: q._id, optionIds: shuffleList((q.options || []).map((o) => o._id)) }))
    : undefined;

  let attempt;
  try {
    attempt = await ExamAttempt.create({
      examId: exam._id,
      serviceAccessId: access._id,
      providerId: provider._id,
      attemptNumber: attempts.length + 1,
      status: "in_progress",
      startedAt: now,
      expiresAt: new Date(expires),
      resultsReleased: exam.showResultsPolicy !== "after_review",
      questionOrder,
      ...(optionOrders ? { optionOrders } : {}),
      answers: []
    });
  } catch (error) {
    if (error.code === 11000) throw httpError(409, "An attempt is already running. Reload the page.", "ATTEMPT_RUNNING");
    throw error;
  }
  await ServiceAccess.updateOne(
    { _id: access._id, status: { $in: ["assessment_scheduled", "in_assessment", "assessment_in_progress"] } },
    {
      $set: { status: "assessment_in_progress", "assessment.status": "in_progress" },
      $push: { history: { status: "assessment_in_progress", at: now, actor: "provider", by: user._id, note: `online exam attempt ${attempt.attemptNumber}` } }
    }
  );
  return attemptPayload(attempt.toObject(), exam);
};

// Checks answers against the exam: known questions, valid options / values. Returns the clean list.
const cleanAnswers = (exam, answers) => {
  if (!Array.isArray(answers) || answers.length > 200) throw httpError(400, "answers must be a list.", "VALIDATION_ERROR");
  const questionOf = new Map((exam.questions || []).map((q) => [String(q._id), q]));
  const clean = new Map();
  answers.forEach((raw) => {
    const question = questionOf.get(String(raw?.questionId));
    if (!question) throw httpError(400, "An answer points at an unknown question.", "VALIDATION_ERROR");
    const answer = { questionId: question._id };
    if (question.type === "mcq") {
      if (raw.optionId == null || raw.optionId === "") answer.optionId = undefined;
      else if (!(question.options || []).some((o) => String(o._id) === String(raw.optionId))) {
        throw httpError(400, "An answer points at an unknown option.", "VALIDATION_ERROR");
      } else answer.optionId = raw.optionId;
    } else if (question.type === "multi_select") {
      const optionSet = new Set((question.options || []).map((o) => String(o._id)));
      const rawIds = Array.isArray(raw.selectedOptionIds) ? raw.selectedOptionIds : [];
      const deduped = [];
      for (const oid of rawIds) {
        if (!optionSet.has(String(oid))) throw httpError(400, "An answer points at an unknown option.", "VALIDATION_ERROR");
        if (!deduped.some((existing) => String(existing) === String(oid))) deduped.push(oid);
      }
      answer.selectedOptionIds = deduped;
    } else if (question.type === "true_false") {
      if (raw.boolValue != null && typeof raw.boolValue !== "boolean") throw httpError(400, "A true/false answer must be true or false.", "VALIDATION_ERROR");
      answer.boolValue = raw.boolValue ?? undefined;
    } else {
      const maxLen = question.type === "essay" ? 5000 : 2000;
      if (raw.text != null && (typeof raw.text !== "string" || raw.text.length > maxLen)) {
        throw httpError(400, `Answer text cannot exceed ${maxLen} characters.`, "VALIDATION_ERROR");
      }
      answer.text = raw.text ? raw.text.trim() : "";
    }
    clean.set(String(question._id), answer);
  });
  return clean;
};

const loadRunningAttempt = async (user, attemptId) => {
  if (!isObjectId(attemptId)) throw httpError(404, "Attempt not found.", "NOT_FOUND");
  const provider = await providerOfUser(user._id);
  const attempt = await ExamAttempt.findOne({ _id: attemptId, providerId: provider._id }).lean();
  if (!attempt) throw httpError(404, "Attempt not found.", "NOT_FOUND");
  const [exam, access] = await Promise.all([OnlineExam.findById(attempt.examId).lean(), ServiceAccess.findById(attempt.serviceAccessId).lean()]);
  if (!exam || !access) throw httpError(404, "Attempt not found.", "NOT_FOUND");
  return { attempt, exam, access };
};

// Merges new answers into the saved ones (same question = replaced)
const mergeAnswers = (saved, incoming) => {
  const merged = new Map((saved || []).map((a) => [String(a.questionId), a]));
  incoming.forEach((answer, key) => merged.set(key, answer));
  return [...merged.values()];
};

// PUT /api/provider/online-exams/attempts/:attemptId/answers   { answers: [{ questionId, optionId | boolValue | text }] }
const saveAnswers = async (user, attemptId, { answers }) => {
  const { attempt, exam, access } = await loadRunningAttempt(user, attemptId);
  const settled = await settleIfExpired(attempt, exam, access);
  if (settled.status !== "in_progress") throw httpError(400, "The time of this attempt is over.", "ATTEMPT_EXPIRED");
  const incoming = cleanAnswers(exam, answers);
  const saved = await ExamAttempt.findOneAndUpdate(
    { _id: attempt._id, status: "in_progress", expiresAt: { $gte: new Date(Date.now() - GRACE_MS) } },
    { $set: { answers: mergeAnswers(attempt.answers, incoming) } },
    { returnDocument: "after" }
  );
  if (!saved) throw httpError(400, "The time of this attempt is over.", "ATTEMPT_EXPIRED");
  return { savedAt: new Date(), expiresAt: saved.expiresAt, answered: saved.answers.length };
};

// POST /api/provider/online-exams/attempts/:attemptId/submit   { answers? }  (the last answers can come with it)
const submitAttempt = async (user, attemptId, body = {}) => {
  const { attempt, exam, access } = await loadRunningAttempt(user, attemptId);
  if (attempt.status !== "in_progress") throw httpError(409, "This attempt was already submitted.", "ALREADY_SUBMITTED");
  let current = attempt;
  const late = Date.now() > new Date(attempt.expiresAt).getTime() + GRACE_MS;
  if (!late && body.answers) {
    const incoming = cleanAnswers(exam, body.answers);
    current = { ...attempt, answers: mergeAnswers(attempt.answers, incoming) };
  }
  const finished = await finalize(current, exam, access, { expired: late });
  return shapeAttemptSummary(finished);
};

// GET /api/provider/online-exams/attempts/:attemptId   the running attempt (resume) or the result of a finished one
const getAttempt = async (user, attemptId) => {
  const { attempt, exam, access } = await loadRunningAttempt(user, attemptId);
  const settled = await settleIfExpired(attempt, exam, access);
  if (settled.status === "in_progress") return { running: true, ...attemptPayload(settled, exam) };
  const released = settled.status === "graded" && settled.resultsReleased !== false;
  const explanations =
    released && exam.showCorrectAnswersAfterGrading
      ? sortedQuestions(exam)
          .filter((q) => q.explanationEn || q.explanationAr)
          .map((q) => ({ questionId: q._id, explanationEn: q.explanationEn || "", explanationAr: q.explanationAr || "" }))
      : [];
  // results: score, passingScore and feedback ONLY when released; never expose correct answers unless permitted
  return {
    running: false,
    ...shapeAttemptSummary(settled),
    passingScore: exam.passingScore,
    feedback: released ? (settled.answers || []).filter((a) => a.feedback).map((a) => ({ questionId: a.questionId, feedback: a.feedback })) : [],
    explanations
  };
};

module.exports = {
  listMyExams,
  getMyExam,
  startAttempt,
  saveAnswers,
  submitAttempt,
  getAttempt,
  // exported for tests of the grading rules
  grade
};
