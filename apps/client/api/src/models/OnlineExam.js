const mongoose = require("mongoose");

// Online exams (SCHEMA.md 4.21, v3) - written ONLY by the Admin API (the exam builder). The Client API reads them
// to run an attempt. The correct answers (correctOptionId / correctBoolean) are read ONLY by the grading code in
// services/onlineExam.service.js and are never sent to a provider.
const optionSchema = new mongoose.Schema({ text: String, textEn: String, textAr: String });

const questionSchema = new mongoose.Schema({
  type: { type: String, enum: ["mcq", "multi_select", "true_false", "short_answer", "essay"] },
  text: String,
  textEn: String,
  textAr: String,
  explanationEn: String,
  explanationAr: String,
  isRequired: { type: Boolean, default: true },
  bankQuestionId: mongoose.Schema.Types.ObjectId,
  options: { type: [optionSchema], default: undefined },
  correctOptionId: mongoose.Schema.Types.ObjectId,
  correctOptionIds: { type: [mongoose.Schema.Types.ObjectId], default: undefined },
  correctBoolean: Boolean,
  points: Number,
  order: Number
});

const onlineExamSchema = new mongoose.Schema(
  {
    code: String,
    title: String,
    titleEn: String,
    titleAr: String,
    descriptionEn: String,
    descriptionAr: String,
    categoryId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCategory" },
    catalogId: { type: mongoose.Schema.Types.ObjectId, ref: "ServiceCatalog" },
    instructions: String,
    instructionsEn: String,
    instructionsAr: String,
    durationMinutes: Number,
    passingScore: Number,
    maxAttempts: Number,
    randomizeQuestions: { type: Boolean, default: false },
    randomizeAnswers: { type: Boolean, default: false },
    showResultsPolicy: { type: String, default: "immediate" },
    showCorrectAnswersAfterGrading: { type: Boolean, default: false },
    timezone: { type: String, default: "Africa/Cairo" },
    startAt: Date,
    endAt: Date,
    status: String,
    questions: { type: [questionSchema], default: [] },
    publishedAt: Date
  },
  { timestamps: true }
);

module.exports = mongoose.model("OnlineExam", onlineExamSchema, "onlineexams");
