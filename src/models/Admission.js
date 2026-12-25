const mongoose = require('mongoose');

const admissionSchema = new mongoose.Schema(
  {
    centerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Center',
      required: true,
      index: true,
    },
    admissionNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    courseId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Course',
      required: true,
      index: true,
    },
    batchId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Batch',
      required: true,
      index: true,
    },
    fullName: { type: String, required: true, trim: true, maxlength: 100 },
    fatherName: { type: String, required: true, trim: true, maxlength: 100 },
    motherName: { type: String, default: '', trim: true, maxlength: 100 },
    dob: { type: String, required: true, trim: true },
    gender: {
      type: String,
      enum: ['Male', 'Female', 'Other'],
      required: true,
    },
    mobile: {
      type: String,
      required: true,
      trim: true,
      match: [/^\d{10}$/, 'Valid 10-digit mobile number is required'],
      index: true,
    },
    email: { type: String, default: '', trim: true, lowercase: true },
    address: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    district: { type: String, required: true, trim: true },
    qualification: { type: String, required: true, trim: true },
    photoUrl: { type: String, default: '' },
    documentUrls: [{ type: String }],
    feeAmount: { type: Number, default: 0 },
    registrationFee: { type: Number, default: 0 },
    paymentStatus: {
      type: String,
      enum: ['pending', 'paid', 'partial', 'refunded'],
      default: 'pending',
    },
    status: {
      type: String,
      enum: ['pending', 'under_review', 'approved', 'rejected', 'cancelled'],
      default: 'pending',
      index: true,
    },
    remarks: { type: String, default: '', trim: true },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: { type: Date, default: null },
    studentUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    collection: 'admissions',
    timestamps: true,
  }
);

admissionSchema.index({ centerId: 1, status: 1, createdAt: -1 });

module.exports = mongoose.model('Admission', admissionSchema);
