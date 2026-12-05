// Reusable question bank entries (v3, `questionbankentries`):
// Questions can be created independently, tagged by category and skill/competency, and inserted into exams as
// independent snapshots so editing or archiving a bank item never mutates published exams or past attempts.
const crypto = require('node:crypto');
const mongoose = require('mongoose');
const { QUESTION_TYPES } = require('../constants');

const bankOptionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true, minlength: 1, maxlength: 300 },
  textEn: { type: String, trim: true, maxlength: 300 },
  textAr: { type: String, trim: true, maxlength: 300 },
});

const questionBankSchema = new mongoose.Schema(
  {
    code: { type: String, trim: true, uppercase: true, maxlength: 40 },
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory' },
    tags: { type: [String], default: [] },
    type: { type: String, enum: { values: QUESTION_TYPES, message: 'Invalid question type' }, required: true },
    text: { type: String, required: true, trim: true, minlength: 3, maxlength: 2000 },
    textEn: { type: String, trim: true, maxlength: 2000 },
    textAr: { type: String, trim: true, maxlength: 2000 },
    explanationEn: { type: String, trim: true, maxlength: 1000 },
    explanationAr: { type: String, trim: true, maxlength: 1000 },
    isRequired: { type: Boolean, default: true },
    options: { type: [bankOptionSchema], default: undefined },
    correctOptionId: { type: mongoose.Schema.Types.ObjectId },
    correctOptionIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
    correctBoolean: { type: Boolean },
    points: { type: Number, required: true, min: 1, max: 100, default: 5 },
    isActive: { type: Boolean, required: true, default: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'Staff' },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

questionBankSchema.index({ code: 1 }, { unique: true, partialFilterExpression: { code: { $type: 'string' } } });
questionBankSchema.index({ isActive: 1, categoryId: 1, updatedAt: -1 });
questionBankSchema.index({ tags: 1 });

questionBankSchema.pre('validate', function () {
  if (!this.code) this.code = `QB-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  if (!this.text) this.text = this.textEn || this.textAr || '';
  (this.options || []).forEach((o) => {
    if (!o.text) o.text = o.textEn || o.textAr || '';
  });
  if (this.type === 'mcq') {
    const options = this.options || [];
    if (options.length < 2 || options.length > 6) this.invalidate('options', 'MCQ requires 2 to 6 options');
    if (!this.correctOptionId || !options.some((o) => String(o._id) === String(this.correctOptionId))) {
      this.invalidate('correctOptionId', 'Choose the correct option');
    }
  } else if (this.type === 'multi_select') {
    const options = this.options || [];
    const correctIds = this.correctOptionIds || [];
    const set = new Set(options.map((o) => String(o._id)));
    if (options.length < 2 || options.length > 6) this.invalidate('options', 'Multiple select requires 2 to 6 options');
    if (!correctIds.length || correctIds.some((id) => !set.has(String(id)))) {
      this.invalidate('correctOptionIds', 'Choose at least one correct option');
    }
  } else if (this.type === 'true_false') {
    if (typeof this.correctBoolean !== 'boolean') this.invalidate('correctBoolean', 'Choose true or false');
  }
});

module.exports = mongoose.model('QuestionBank', questionBankSchema, 'questionbankentries');
