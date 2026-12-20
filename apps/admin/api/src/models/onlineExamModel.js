// An online exam (SCHEMA.md 4.21, v3), built by the admin for a catalog service and assigned to individual provider
// service applications. Questions: multiple choice and true/false are graded automatically when the attempt is
// submitted; short answers are graded by hand (examattempts). The correct answers NEVER leave the Admin API and the
// Client API never sends them to a provider before the attempt is submitted.
// Questions can be edited while the exam is a draft; once published the question set is locked (attempts point at
// question ids), so a change means a new exam.
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { ONLINE_EXAM_STATUSES, QUESTION_TYPES, SHOW_RESULTS_POLICIES } = require('../constants');

const optionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, minlength: 1, maxlength: 300 },
  textEn: { type: String, trim: true, maxlength: 300 },
  textAr: { type: String, trim: true, maxlength: 300 },
});

const questionSchema = new mongoose.Schema({
  type: { type: String, enum: { values: QUESTION_TYPES, message: 'Invalid question type' }, required: true },
  text: { type: String, required: true, trim: true, minlength: 3, maxlength: 2000 },
  textEn: { type: String, trim: true, maxlength: 2000 },
  textAr: { type: String, trim: true, maxlength: 2000 },
  explanationEn: { type: String, trim: true, maxlength: 1000 },
  explanationAr: { type: String, trim: true, maxlength: 1000 },
  isRequired: { type: Boolean, default: true },
  bankQuestionId: { type: mongoose.Schema.Types.ObjectId, ref: 'QuestionBank' },
  options: { type: [optionSchema], default: undefined }, // mcq / multi_select: 2 to 6
  correctOptionId: { type: mongoose.Schema.Types.ObjectId }, // mcq
  correctOptionIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined }, // multi_select
  correctBoolean: { type: Boolean }, // true_false
  points: { type: Number, required: true, min: 1, max: 100 },
  order: { type: Number, min: 0, default: 0 },
});

const onlineExamSchema = new mongoose.Schema(
  {
    code: { type: String, trim: true, uppercase: true, maxlength: 40 },
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 150 },
    titleEn: { type: String, trim: true, maxlength: 150 },
    titleAr: { type: String, trim: true, maxlength: 150 },
    descriptionEn: { type: String, trim: true, maxlength: 1500 },
    descriptionAr: { type: String, trim: true, maxlength: 1500 },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory' },
    catalogId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCatalog' },
    instructions: { type: String, trim: true, maxlength: 3000 },
    instructionsEn: { type: String, trim: true, maxlength: 3000 },
    instructionsAr: { type: String, trim: true, maxlength: 3000 },
    durationMinutes: { type: Number, required: true, min: 5, max: 300 },
    passingScore: { type: Number, required: true, min: 1, max: 100 }, // percent of the total points
    maxAttempts: { type: Number, required: true, min: 1, max: 10, default: 1 },
    randomizeQuestions: { type: Boolean, default: false },
    randomizeAnswers: { type: Boolean, default: false },
    showResultsPolicy: { type: String, enum: { values: SHOW_RESULTS_POLICIES, message: 'Invalid showResultsPolicy' }, default: 'immediate' },
    showCorrectAnswersAfterGrading: { type: Boolean, default: false },
    timezone: { type: String, trim: true, default: 'Africa/Cairo', maxlength: 60 },
    startAt: Date, // optional window: no attempt can start outside it
    endAt: Date,
    status: { type: String, enum: { values: ONLINE_EXAM_STATUSES, message: 'Invalid exam status' }, default: 'draft' },
    questions: { type: [questionSchema], default: [] },
    publishedAt: Date,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

onlineExamSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
onlineExamSchema.index({ catalogId: 1, status: 1 });
onlineExamSchema.index({ categoryId: 1, status: 1 });
onlineExamSchema.index({ status: 1, updatedAt: -1 });

onlineExamSchema.pre('validate', function () {
  if (!this.code) this.code = `EXAM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  if (!this.title) this.title = this.titleEn || this.titleAr || '';
  if (!this.instructions) this.instructions = this.instructionsEn || this.instructionsAr || '';
  (this.questions || []).forEach((q) => {
    if (!q.text) q.text = q.textEn || q.textAr || '';
    (q.options || []).forEach((o) => {
      if (!o.text) o.text = o.textEn || o.textAr || '';
    });
  });

  if (this.startAt && this.endAt && this.startAt >= this.endAt) this.invalidate('endAt', 'endAt must be after startAt');
  if (this.questions.length > 100) this.invalidate('questions', 'An exam has at most 100 questions');
  this.questions.forEach((question, index) => {
    const path = `questions.${index}`;
    if (question.type === 'mcq') {
      const options = question.options || [];
      if (options.length < 2 || options.length > 6) this.invalidate(`${path}.options`, 'A multiple-choice question needs 2 to 6 options');
      if (!question.correctOptionId || !options.some((option) => String(option._id) === String(question.correctOptionId))) {
        this.invalidate(`${path}.correctOptionId`, 'Choose the correct option');
      }
    } else if (question.type === 'multi_select') {
      const options = question.options || [];
      const correctIds = question.correctOptionIds || [];
      if (options.length < 2 || options.length > 6) this.invalidate(`${path}.options`, 'A multiple-select question needs 2 to 6 options');
      const optionIdSet = new Set(options.map((option) => String(option._id)));
      if (!correctIds.length || correctIds.some((id) => !optionIdSet.has(String(id)))) {
        this.invalidate(`${path}.correctOptionIds`, 'Choose at least one correct option');
      }
    } else if (question.type === 'true_false') {
      if (typeof question.correctBoolean !== 'boolean') this.invalidate(`${path}.correctBoolean`, 'Choose true or false');
    }
  });
  if (this.status === 'published' && this.questions.length === 0) {
    this.invalidate('questions', 'A published exam needs at least one question');
  }
});

onlineExamSchema.virtual('totalPoints').get(function () {
  return (this.questions || []).reduce((sum, question) => sum + (question.points || 0), 0);
});

module.exports = mongoose.model('OnlineExam', onlineExamSchema, 'onlineexams');
