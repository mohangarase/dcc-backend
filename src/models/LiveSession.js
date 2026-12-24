const mongoose = require('mongoose');

const liveSessionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Live session title is required'],
      trim: true,
      maxlength: [140, 'Title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      trim: true,
      default: '',
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    roomCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    status: {
      type: String,
      enum: ['live', 'ended'],
      default: 'live',
      index: true,
    },
    startedAt: {
      type: Date,
      default: Date.now,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    webcamEnabled: {
      type: Boolean,
      default: true,
    },
    micEnabled: {
      type: Boolean,
      default: true,
    },
    screenShareEnabled: {
      type: Boolean,
      default: false,
    },
    streamMeta: {
      cameraStreamId: { type: String, default: '' },
      screenStreamId: { type: String, default: '' },
    },
  },
  {
    collection: 'live_sessions',
    timestamps: true,
  }
);

liveSessionSchema.index({ status: 1, startedAt: -1 });

module.exports = mongoose.model('LiveSession', liveSessionSchema);
