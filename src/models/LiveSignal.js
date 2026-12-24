const mongoose = require('mongoose');

const liveSignalSchema = new mongoose.Schema(
  {
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LiveSession',
      required: true,
      index: true,
    },
    fromPeerId: {
      type: String,
      required: true,
      trim: true,
    },
    fromUser: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    fromRole: {
      type: String,
      enum: ['admin', 'student'],
      required: true,
    },
    toPeerId: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['viewer-joined', 'viewer-left', 'offer', 'answer', 'ice-candidate'],
      required: true,
    },
    payload: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    delivered: {
      type: Boolean,
      default: false,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      expires: 300,
    },
  },
  {
    collection: 'live_signals',
  }
);

liveSignalSchema.index({ session: 1, toPeerId: 1, delivered: 1, createdAt: 1 });

module.exports = mongoose.model('LiveSignal', liveSignalSchema);
