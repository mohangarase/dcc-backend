const mongoose = require('mongoose');

const typingParagraphSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Paragraph title is required'],
      trim: true,
      maxlength: 140,
    },
    content: {
      type: String,
      required: [true, 'Paragraph text is required'],
      trim: true,
      minlength: [50, 'Paragraph must be at least 50 characters'],
    },
    difficulty: {
      type: String,
      enum: ['easy', 'medium', 'hard'],
      default: 'medium',
    },
    language: {
      type: String,
      enum: ['english', 'hindi'],
      default: 'english',
      index: true,
    },
    category: {
      type: String,
      default: 'General',
      trim: true,
    },
    wordCount: {
      type: Number,
      default: 0,
    },
    charCount: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    collection: 'typing_paragraphs',
    timestamps: true,
  }
);

typingParagraphSchema.pre('save', function (next) {
  const clean = (this.content || '').replace(/\s+/g, ' ').trim();
  this.content = clean;
  this.charCount = clean.length;
  this.wordCount = clean ? clean.split(' ').length : 0;
  next();
});

typingParagraphSchema.index({ isActive: 1, language: 1, difficulty: 1, createdAt: -1 });

module.exports = mongoose.model('TypingParagraph', typingParagraphSchema);
