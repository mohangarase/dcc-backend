const mongoose = require('mongoose');

const centerSettingsSchema = new mongoose.Schema(
  {
    key: {
      type: String,
      default: 'default',
      unique: true,
    },
    centerName: {
      type: String,
      default: 'Dhakshita Computer Center',
      trim: true,
      maxlength: 120,
    },
    address: {
      type: String,
      default: 'Main Education Campus, Computer Training Wing',
      trim: true,
      maxlength: 250,
    },
    timings: {
      type: String,
      default: 'Monday – Saturday: 8:00 AM – 7:00 PM',
      trim: true,
      maxlength: 140,
    },
    callNumber: {
      type: String,
      default: '+919999999999',
      trim: true,
      maxlength: 30,
    },
    whatsappNumber: {
      type: String,
      default: '919999999999',
      trim: true,
      maxlength: 30,
    },
    supportEmail: {
      type: String,
      default: '',
      trim: true,
      maxlength: 120,
    },
    aboutText: {
      type: String,
      default:
        'Dhakshita Computer Center (DCC) is dedicated to empowering students with practical computer education, MS Office mastery, programming fundamentals, English & Hindi typing skills, live classes, and interactive online mock tests.',
      trim: true,
      maxlength: 2000,
    },
    directorName: {
      type: String,
      default: 'DCC Faculty & Administration',
      trim: true,
      maxlength: 120,
    },
    establishedYear: {
      type: String,
      default: '2020',
      trim: true,
      maxlength: 20,
    },
  },
  {
    collection: 'center_settings',
    timestamps: true,
  }
);

module.exports = mongoose.model('CenterSettings', centerSettingsSchema);
