const mongoose = require('mongoose');

const centerSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Center name is required'],
      trim: true,
      maxlength: 140,
    },
    code: {
      type: String,
      required: [true, 'Center code is required'],
      unique: true,
      trim: true,
      uppercase: true,
    },
    tagline: {
      type: String,
      default: 'Practical Computer Education & Skill Development',
      trim: true,
    },
    address: {
      type: String,
      default: 'Main Education Campus, Computer Training Wing',
      trim: true,
    },
    phone: {
      type: String,
      default: '+919999999999',
      trim: true,
    },
    whatsapp: {
      type: String,
      default: '919999999999',
      trim: true,
    },
    email: {
      type: String,
      default: '',
      trim: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
  },
  {
    collection: 'centers',
    timestamps: true,
  }
);

module.exports = mongoose.model('Center', centerSchema);
