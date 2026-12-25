const mongoose = require('mongoose');

const batchSchema = new mongoose.Schema(
  {
    centerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Center',
      required: true,
      index: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: [true, 'Course is required'],
      index: true,
    },
    teacherIds: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    name: {
      type: String,
      required: [true, 'Batch name is required'],
      trim: true,
      maxlength: 120,
    },
    code: {
      type: String,
      required: [true, 'Batch code is required'],
      trim: true,
      uppercase: true,
    },
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      default: null,
    },
    timing: {
      type: String,
      required: [true, 'Class timing is required'],
      trim: true,
    },
    daysOfWeek: {
      type: String,
      default: 'Mon - Sat',
      trim: true,
    },
    maxCapacity: {
      type: Number,
      required: true,
      min: 1,
      default: 30,
    },
    enrolledCount: {
      type: Number,
      min: 0,
      default: 0,
    },
    roomName: {
      type: String,
      default: 'Lab 1',
      trim: true,
    },
    status: {
      type: String,
      enum: ['upcoming', 'active', 'full', 'completed', 'cancelled'],
      default: 'active',
      index: true,
    },
  },
  {
    collection: 'batches',
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

batchSchema.virtual('availableSeats').get(function () {
  return Math.max(0, (this.maxCapacity || 0) - (this.enrolledCount || 0));
});

batchSchema.index({ centerId: 1, code: 1 }, { unique: true });
batchSchema.index({ courseId: 1, status: 1 });

module.exports = mongoose.model('Batch', batchSchema);
