const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema(
  {
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Quiz',
      required: true,
      index: true,
    },
    questionText: {
      type: String,
      required: [true, 'Question text is required'],
      trim: true,
    },
    options: {
      type: [String],
      required: [true, 'Exactly 4 options are required'],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 4 && arr.every((o) => o && o.trim().length > 0),
        message: 'A question must have exactly 4 non-empty options',
      },
    },
    correctOptionIndex: {
      type: Number,
      required: [true, 'Correct option index (0-3) is required'],
      min: 0,
      max: 3,
    },
    marks: {
      type: Number,
      default: 1,
      min: 1,
    },
    explanation: {
      type: String,
      default: '',
      trim: true,
    },
    order: {
      type: Number,
      default: 0,
    },
  },
  {
    collection: 'questions',
    timestamps: true,
  }
);

questionSchema.index({ quizId: 1, order: 1, createdAt: 1 });

module.exports = mongoose.model('Question', questionSchema);
