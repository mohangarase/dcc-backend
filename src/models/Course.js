const mongoose = require('mongoose');

const subjectItemSchema = new mongoose.Schema(
  {
    code: { type: String, trim: true, default: '' },
    name: { type: String, required: true, trim: true },
    hasPractical: { type: Boolean, default: true },
    credits: { type: Number, default: 4 },
    topics: [{ type: String, trim: true }],
  },
  { _id: false }
);

const semesterSchema = new mongoose.Schema(
  {
    semesterNumber: { type: Number, required: true, min: 1 },
    title: { type: String, required: true, trim: true },
    subjects: [subjectItemSchema],
  },
  { _id: false }
);

const courseSchema = new mongoose.Schema(
  {
    centerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Center',
      required: true,
      index: true,
    },
    code: {
      type: String,
      required: [true, 'Course code is required'],
      trim: true,
      uppercase: true,
    },
    slug: {
      type: String,
      required: [true, 'Course slug is required'],
      trim: true,
      lowercase: true,
    },
    title: {
      type: String,
      required: [true, 'Course title is required'],
      trim: true,
      maxlength: 140,
    },
    shortName: {
      type: String,
      trim: true,
      default: '',
    },
    programType: {
      type: String,
      enum: ['cpct', 'dca', 'pgdca', 'certificate', 'other'],
      default: 'other',
    },
    durationLabel: {
      type: String,
      required: [true, 'Duration is required'],
      trim: true,
    },
    totalFee: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    registrationFee: {
      type: Number,
      min: 0,
      default: 500,
    },
    eligibility: {
      type: String,
      default: '10th / 12th Pass',
      trim: true,
    },
    description: {
      type: String,
      default: '',
      trim: true,
    },
    highlights: [{ type: String, trim: true }],
    semesters: [semesterSchema],
    cpctConfig: {
      hindiLayouts: {
        type: [String],
        default: ['Remington Gail', 'Inscript'],
      },
      examSections: {
        type: [String],
        default: [
          'Computer Proficiency',
          'Reasoning & General Awareness',
          'Quantitative Aptitude',
          'English Typing',
          'Hindi Typing',
        ],
      },
      englishTargetWpm: { type: Number, default: 30 },
      hindiTargetWpm: { type: Number, default: 20 },
      examRuleNotes: {
        type: String,
        default: 'Configurable according to latest official MP CPCT guidelines.',
      },
    },
    academicRuleNotes: {
      type: String,
      default: 'Syllabus and exam pattern are configurable per institute or affiliated university.',
      trim: true,
    },
    isFeatured: {
      type: Boolean,
      default: true,
    },
    isPublished: {
      type: Boolean,
      default: true,
      index: true,
    },
    displayOrder: {
      type: Number,
      default: 1,
    },
  },
  {
    collection: 'courses',
    timestamps: true,
  }
);

courseSchema.index({ centerId: 1, code: 1 }, { unique: true });
courseSchema.index({ centerId: 1, slug: 1 }, { unique: true });

module.exports = mongoose.model('Course', courseSchema);
