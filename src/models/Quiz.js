const mongoose = require('mongoose');

const quizSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Quiz title is required'],
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      required: [true, 'Quiz description is required'],
      trim: true,
    },
    instructions: {
      type: String,
      default:
        'Read each question carefully. Select one option before the timer ends. The quiz submits automatically when time expires.',
      trim: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: [true, 'Category is required'],
    },
    totalQuestions: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalMarks: {
      type: Number,
      default: 0,
      min: 0,
    },
    passingMarks: {
      type: Number,
      required: [true, 'Passing marks are required'],
      min: 0,
      default: 0,
    },
    durationMinutes: {
      type: Number,
      required: [true, 'Quiz duration is required'],
      min: [1, 'Duration must be at least 1 minute'],
      max: [180, 'Duration cannot exceed 180 minutes'],
    },
    isPublished: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    collection: 'quizzes',
    timestamps: true,
  }
);

quizSchema.index({ isPublished: 1, categoryId: 1, createdAt: -1 });

module.exports = mongoose.model('Quiz', quizSchema);
