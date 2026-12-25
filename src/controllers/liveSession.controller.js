const crypto = require('crypto');
const LiveSession = require('../models/LiveSession');
const LiveSessionParticipant = require('../models/LiveSessionParticipant');
const LiveSignal = require('../models/LiveSignal');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const {
  emitToSession,
  emitToAdmins,
  getConnectedParticipantsList,
  broadcastParticipantsToAdmins,
} = require('../services/webrtcSignaling.service');

const DEFAULT_ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
];

function getIceServers() {
  if (process.env.WEBRTC_ICE_SERVERS) {
    try {
      const parsed = JSON.parse(process.env.WEBRTC_ICE_SERVERS);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (_err) {
      // Fall back to default public STUN servers
    }
  }
  return DEFAULT_ICE_SERVERS;
}

function formatSession(sessionDoc, connectedCount = 0) {
  const s = sessionDoc.toObject ? sessionDoc.toObject() : sessionDoc;
  return {
    _id: s._id,
    title: s.title,
    description: s.description || '',
    roomCode: s.roomCode,
    host: s.host,
    status: s.status,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    webcamEnabled: Boolean(s.webcamEnabled),
    micEnabled: Boolean(s.micEnabled),
    screenShareEnabled: Boolean(s.screenShareEnabled),
    streamMeta: s.streamMeta || { cameraStreamId: '', screenStreamId: '' },
    connectedCount,
  };
}

// ---------------- ADMIN CONTROLLERS ----------------

exports.startLiveSession = asyncHandler(async (req, res) => {
  const title = (req.body.title || '').trim() || 'DCC Live Class';
  const description = (req.body.description || '').trim();
  const roomCode = `live-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;

  const session = await LiveSession.create({
    title,
    description,
    roomCode,
    host: req.user.id,
    status: 'live',
    startedAt: new Date(),
    webcamEnabled: req.body.webcamEnabled !== false,
    micEnabled: req.body.micEnabled !== false,
    screenShareEnabled: Boolean(req.body.screenShareEnabled),
  });

  await session.populate('host', 'fullName mobile role');

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Live classroom session started',
    data: {
      session: formatSession(session, 0),
      iceServers: getIceServers(),
    },
  });
});

exports.stopLiveSession = asyncHandler(async (req, res) => {
  const session = await LiveSession.findById(req.params.id);
  if (!session) {
    throw new ApiError(404, 'Live session not found');
  }

  if (session.status !== 'ended') {
    session.status = 'ended';
    session.endedAt = new Date();
    session.webcamEnabled = false;
    session.micEnabled = false;
    session.screenShareEnabled = false;
    await session.save();
  }

  await LiveSessionParticipant.updateMany(
    { session: session._id, isConnected: true },
    { $set: { isConnected: false, leftAt: new Date() } }
  );

  await LiveSignal.deleteMany({ session: session._id });

  emitToSession(session._id.toString(), 'live:session-ended', {
    sessionId: session._id.toString(),
  });

  return ApiResponse.success(res, {
    message: 'Live classroom session stopped',
    data: { session: formatSession(session, 0) },
  });
});

exports.deleteLiveSession = asyncHandler(async (req, res) => {
  const session = await LiveSession.findById(req.params.id);
  if (!session) {
    throw new ApiError(404, 'Live session not found');
  }

  if (session.status === 'live') {
    emitToSession(session._id.toString(), 'live:session-ended', {
      sessionId: session._id.toString(),
    });
  }

  await Promise.all([
    LiveSessionParticipant.deleteMany({ session: session._id }),
    LiveSignal.deleteMany({ session: session._id }),
    LiveSession.findByIdAndDelete(session._id),
  ]);

  return ApiResponse.success(res, { message: 'Live session deleted successfully' });
});

exports.listAdminLiveSessions = asyncHandler(async (_req, res) => {
  const sessions = await LiveSession.find()
    .populate('host', 'fullName mobile')
    .sort({ status: 1, startedAt: -1 })
    .limit(30)
    .lean();

  const liveIds = sessions.filter((s) => s.status === 'live').map((s) => s._id);
  const countMap = {};

  if (liveIds.length > 0) {
    const counts = await LiveSessionParticipant.aggregate([
      { $match: { session: { $in: liveIds }, role: 'student', isConnected: true } },
      { $group: { _id: '$session', count: { $sum: 1 } } },
    ]);
    for (const c of counts) {
      countMap[c._id.toString()] = c.count;
    }
  }

  const formatted = sessions.map((s) => formatSession(s, countMap[s._id.toString()] || 0));

  return ApiResponse.success(res, {
    data: {
      sessions: formatted,
      iceServers: getIceServers(),
    },
  });
});

exports.updateMediaState = asyncHandler(async (req, res) => {
  const session = await LiveSession.findById(req.params.id);
  if (!session) {
    throw new ApiError(404, 'Live session not found');
  }
  if (session.status !== 'live') {
    throw new ApiError(400, 'Cannot update media state of an ended session');
  }

  if (typeof req.body.webcamEnabled === 'boolean') {
    session.webcamEnabled = req.body.webcamEnabled;
  }
  if (typeof req.body.micEnabled === 'boolean') {
    session.micEnabled = req.body.micEnabled;
  }
  if (typeof req.body.screenShareEnabled === 'boolean') {
    session.screenShareEnabled = req.body.screenShareEnabled;
  }
  if (req.body.streamMeta && typeof req.body.streamMeta === 'object') {
    session.streamMeta = {
      cameraStreamId: String(req.body.streamMeta.cameraStreamId || ''),
      screenStreamId: String(req.body.streamMeta.screenStreamId || ''),
    };
  }

  await session.save();

  emitToSession(session._id.toString(), 'live:media-state', {
    sessionId: session._id.toString(),
    webcamEnabled: session.webcamEnabled,
    micEnabled: session.micEnabled,
    screenShareEnabled: session.screenShareEnabled,
    streamMeta: session.streamMeta,
  });

  return ApiResponse.success(res, {
    message: 'Media state updated',
    data: { session: formatSession(session) },
  });
});

exports.getSessionParticipants = asyncHandler(async (req, res) => {
  const session = await LiveSession.findById(req.params.id);
  if (!session) {
    throw new ApiError(404, 'Live session not found');
  }

  const participants = await getConnectedParticipantsList(session._id);
  return ApiResponse.success(res, {
    data: {
      sessionId: session._id,
      participants,
    },
  });
});

// ---------------- STUDENT & SHARED CONTROLLERS ----------------

exports.listActiveLiveSessions = asyncHandler(async (_req, res) => {
  const sessions = await LiveSession.find({ status: 'live' })
    .populate('host', 'fullName')
    .sort({ startedAt: -1 })
    .lean();

  const ids = sessions.map((s) => s._id);
  const countMap = {};

  if (ids.length > 0) {
    const counts = await LiveSessionParticipant.aggregate([
      { $match: { session: { $in: ids }, role: 'student', isConnected: true } },
      { $group: { _id: '$session', count: { $sum: 1 } } },
    ]);
    for (const c of counts) {
      countMap[c._id.toString()] = c.count;
    }
  }

  return ApiResponse.success(res, {
    data: {
      sessions: sessions.map((s) => formatSession(s, countMap[s._id.toString()] || 0)),
      iceServers: getIceServers(),
    },
  });
});

exports.getLiveSessionDetails = asyncHandler(async (req, res) => {
  const session = await LiveSession.findById(req.params.id).populate('host', 'fullName').lean();
  if (!session) {
    throw new ApiError(404, 'Live session not found');
  }

  const connectedCount = await LiveSessionParticipant.countDocuments({
    session: session._id,
    role: 'student',
    isConnected: true,
  });

  return ApiResponse.success(res, {
    data: {
      session: formatSession(session, connectedCount),
      iceServers: getIceServers(),
    },
  });
});

exports.joinLiveSession = asyncHandler(async (req, res) => {
  const session = await LiveSession.findById(req.params.id).populate('host', 'fullName');
  if (!session) {
    throw new ApiError(404, 'Live session not found');
  }
  if (session.status !== 'live') {
    throw new ApiError(400, 'This live session has already ended');
  }

  const role = req.user.role === 'admin' ? 'admin' : 'student';
  const peerId =
    role === 'admin'
      ? 'admin'
      : (req.body.peerId && String(req.body.peerId).trim()) ||
        `student-${req.user.id}-${crypto.randomBytes(3).toString('hex')}`;

  if (role === 'student') {
    await LiveSessionParticipant.findOneAndUpdate(
      { session: session._id, user: req.user.id, peerId },
      {
        $set: {
          role: 'student',
          isConnected: true,
          joinedAt: new Date(),
          leftAt: null,
          lastSeenAt: new Date(),
        },
      },
      { upsert: true, new: true }
    );

    await LiveSignal.create({
      session: session._id,
      fromPeerId: peerId,
      fromUser: req.user.id,
      fromRole: 'student',
      toPeerId: 'admin',
      type: 'viewer-joined',
      payload: {
        userId: req.user.id,
        fullName: req.user.fullName,
        mobile: req.user.mobile,
      },
    });

    await emitToAdmins(session._id.toString(), 'live:viewer-joined', {
      sessionId: session._id.toString(),
      peerId,
      userId: req.user.id,
      fullName: req.user.fullName,
      mobile: req.user.mobile,
    });
    await broadcastParticipantsToAdmins(session._id.toString());
  }

  return ApiResponse.success(res, {
    message: 'Joined live classroom',
    data: {
      session: formatSession(session),
      peerId,
      permissions: {
        canPublish: role === 'admin',
        canSubscribe: true,
      },
      iceServers: getIceServers(),
    },
  });
});

exports.leaveLiveSession = asyncHandler(async (req, res) => {
  const session = await LiveSession.findById(req.params.id);
  if (!session) {
    throw new ApiError(404, 'Live session not found');
  }

  const peerId = String(req.body.peerId || '').trim();
  const filter = { session: session._id, user: req.user.id, isConnected: true };
  if (peerId) filter.peerId = peerId;

  await LiveSessionParticipant.updateMany(filter, {
    $set: { isConnected: false, leftAt: new Date() },
  });

  if (req.user.role === 'student' && peerId) {
    await LiveSignal.create({
      session: session._id,
      fromPeerId: peerId,
      fromUser: req.user.id,
      fromRole: 'student',
      toPeerId: 'admin',
      type: 'viewer-left',
      payload: {},
    });

    await emitToAdmins(session._id.toString(), 'live:viewer-left', {
      sessionId: session._id.toString(),
      peerId,
    });
    await broadcastParticipantsToAdmins(session._id.toString());
  }

  return ApiResponse.success(res, { message: 'Left live classroom' });
});

exports.sendSignal = asyncHandler(async (req, res) => {
  const { fromPeerId, toPeerId, type, payload } = req.body;
  const session = await LiveSession.findById(req.params.id);
  if (!session || session.status !== 'live') {
    throw new ApiError(400, 'Live session is not active');
  }

  const role = req.user.role;
  if (role === 'student') {
    if (!['answer', 'ice-candidate'].includes(type)) {
      throw new ApiError(403, 'Students have view-only WebRTC permissions');
    }
    if (toPeerId !== 'admin') {
      throw new ApiError(403, 'Students can only signal the session host');
    }
    const ownsPeer = await LiveSessionParticipant.exists({
      session: session._id,
      user: req.user.id,
      peerId: fromPeerId,
    });
    if (!ownsPeer) {
      throw new ApiError(403, 'Invalid peer identifier for this session');
    }
  } else if (role === 'admin') {
    if (!['offer', 'ice-candidate'].includes(type)) {
      throw new ApiError(400, 'Invalid signal type for host');
    }
    if (!toPeerId || toPeerId === 'admin') {
      throw new ApiError(400, 'Valid target student peerId is required');
    }
  } else {
    throw new ApiError(403, 'Unauthorized role');
  }

  const signal = await LiveSignal.create({
    session: session._id,
    fromPeerId: role === 'admin' ? 'admin' : String(fromPeerId).trim(),
    fromUser: req.user.id,
    fromRole: role,
    toPeerId: String(toPeerId).trim(),
    type,
    payload: payload || {},
  });

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Signal queued',
    data: { signalId: signal._id },
  });
});

exports.pollSignals = asyncHandler(async (req, res) => {
  const session = await LiveSession.findById(req.params.id).lean();
  if (!session) {
    throw new ApiError(404, 'Live session not found');
  }

  const requestedPeerId = String(req.query.peerId || '').trim();
  const role = req.user.role;

  let targetPeerId = '';
  if (role === 'admin') {
    targetPeerId = 'admin';
  } else {
    if (!requestedPeerId || requestedPeerId === 'admin') {
      throw new ApiError(403, 'Valid student peerId is required');
    }
    const participant = await LiveSessionParticipant.findOne({
      session: session._id,
      user: req.user.id,
      peerId: requestedPeerId,
    });
    if (!participant) {
      throw new ApiError(403, 'Join the session before polling signals');
    }
    participant.lastSeenAt = new Date();
    await participant.save();
    targetPeerId = requestedPeerId;
  }

  const signals = await LiveSignal.find({
    session: session._id,
    toPeerId: targetPeerId,
    delivered: false,
  })
    .sort({ createdAt: 1 })
    .limit(50)
    .lean();

  if (signals.length > 0) {
    await LiveSignal.updateMany(
      { _id: { $in: signals.map((s) => s._id) } },
      { $set: { delivered: true } }
    );
  }

  return ApiResponse.success(res, {
    data: {
      sessionStatus: session.status,
      webcamEnabled: session.webcamEnabled,
      micEnabled: session.micEnabled,
      screenShareEnabled: session.screenShareEnabled,
      streamMeta: session.streamMeta || { cameraStreamId: '', screenStreamId: '' },
      signals: signals.map((s) => ({
        id: s._id,
        fromPeerId: s.fromPeerId,
        fromRole: s.fromRole,
        type: s.type,
        payload: s.payload,
        createdAt: s.createdAt,
      })),
    },
  });
});
