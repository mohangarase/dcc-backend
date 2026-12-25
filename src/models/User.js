const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
      minlength: [2, 'Full name must be at least 2 characters'],
      maxlength: [80, 'Full name cannot exceed 80 characters'],
    },
    mobile: {
      type: String,
      required: [true, 'Mobile number is required'],
      unique: true,
      trim: true,
      match: [/^\d{10}$/, 'Please provide a valid 10-digit mobile number'],
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['student', 'admin', 'teacher'],
      default: 'student',
    },
    centerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Center',
      default: null,
    },
    profilePhoto: {
      type: String,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    resetOtpHash: {
      type: String,
      select: false,
    },
    resetOtpExpiresAt: {
      type: Date,
      select: false,
    },
    lastLoginAt: {
      type: Date,
    },
  },
  {
    collection: 'users',
    timestamps: true,
  }
);

userSchema.index({ role: 1, isActive: 1 });

module.exports = mongoose.model('User', userSchema);
