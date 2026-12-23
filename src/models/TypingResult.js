const mongoose = require('mongoose');

const typingResultSchema = new mongoose.Schema(
  {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    paragraphId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'TypingParagraph',
      required: true,
      index: true,
    },
    durationMinutes: {
      type: Number,
      enum: [5, 10, 15],
      required: true,
    },
    timeTakenSeconds: {
      type: Number,
      required: true,
      min: 1,
    },
    totalTypedChars: {
      type: Number,
      required: true,
      min: 0,
    },
    correctChars: {
      type: Number,
      required: true,
      min: 0,
    },
    totalMistakes: {
      type: Number,
      required: true,
      min: 0,
    },
    uncorrectedErrors: {
      type: Number,
      default: 0,
      min: 0,
    },
    backspaceCount: {
      type: Number,
      required: true,
      min: 0,
    },
    grossWpm: {
      type: Number,
      required: true,
      min: 0,
    },
    netWpm: {
      type: Number,
      required: true,
      min: 0,
    },
    accuracy: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    completedParagraph: {
      type: Boolean,
      default: false,
    },
    submittedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'typing_results',
    timestamps: true,
  }
);

typingResultSchema.index({ studentId: 1, submittedAt: -1 });
typingResultSchema.index({ netWpm: -1, accuracy: -1 });

module.exports = mongoose.model('TypingResult', typingResultSchema);
