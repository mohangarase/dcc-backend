const mongoose = require('mongoose');

const liveSessionParticipantSchema = new mongoose.Schema(
  {
    session: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'LiveSession',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    role: {
      type: String,
      enum: ['admin', 'student'],
      default: 'student',
    },
    peerId: {
      type: String,
      required: true,
      trim: true,
    },
    isConnected: {
      type: Boolean,
      default: true,
      index: true,
    },
    joinedAt: {
      type: Date,
      default: Date.now,
    },
    leftAt: {
      type: Date,
      default: null,
    },
    lastSeenAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    collection: 'live_session_participants',
    timestamps: true,
  }
);

liveSessionParticipantSchema.index({ session: 1, user: 1, peerId: 1 }, { unique: true });
liveSessionParticipantSchema.index({ session: 1, isConnected: 1 });

module.exports = mongoose.model('LiveSessionParticipant', liveSessionParticipantSchema);
