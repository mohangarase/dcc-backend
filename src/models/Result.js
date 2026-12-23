const mongoose = require('mongoose');

const questionReviewSchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Question',
      required: true,
    },
    questionText: { type: String, required: true },
    options: { type: [String], required: true },
    selectedOptionIndex: { type: Number, default: null },
    correctOptionIndex: { type: Number, required: true },
    isCorrect: { type: Boolean, required: true },
    marks: { type: Number, required: true },
    marksAwarded: { type: Number, required: true },
    explanation: { type: String, default: '' },
  },
  { _id: false }
);

const resultSchema = new mongoose.Schema(
  {
    attemptId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'QuizAttempt',
      required: true,
      unique: true,
    },
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    totalQuestions: { type: Number, required: true },
    correctCount: { type: Number, required: true },
    incorrectCount: { type: Number, required: true },
    unattemptedCount: { type: Number, required: true },
    totalMarks: { type: Number, required: true },
    obtainedMarks: { type: Number, required: true },
    percentage: { type: Number, required: true },
    isPassed: { type: Boolean, required: true },
    timeTakenSeconds: { type: Number, required: true },
    questionReviews: {
      type: [questionReviewSchema],
      default: [],
    },
    submittedAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    collection: 'results',
    timestamps: true,
  }
);

resultSchema.index({ studentId: 1, submittedAt: -1 });
resultSchema.index({ quizId: 1, obtainedMarks: -1, timeTakenSeconds: 1 });

module.exports = mongoose.model('Result', resultSchema);
