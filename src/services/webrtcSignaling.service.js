const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');
const env = require('../config/env');
const User = require('../models/User');
const LiveSession = require('../models/LiveSession');
const LiveSessionParticipant = require('../models/LiveSessionParticipant');

let liveNamespace = null;

function buildSessionRoom(sessionId) {
  return `session:${sessionId}`;
}

async function getConnectedParticipantsList(sessionId) {
  const rows = await LiveSessionParticipant.find({
    session: sessionId,
    role: 'student',
    isConnected: true,
  })
    .populate('user', 'fullName mobile profilePhoto')
    .sort({ joinedAt: -1 })
    .lean();

  return rows.map((row) => ({
    id: row._id.toString(),
    peerId: row.peerId,
    userId: row.user?._id?.toString() || '',
    fullName: row.user?.fullName || 'Student',
    mobile: row.user?.mobile || '',
    profilePhoto: row.user?.profilePhoto || '',
    joinedAt: row.joinedAt,
  }));
}

async function broadcastParticipantsToAdmins(sessionId) {
  if (!liveNamespace) return;
  const participants = await getConnectedParticipantsList(sessionId);
  const sockets = await liveNamespace.in(buildSessionRoom(sessionId)).fetchSockets();
  for (const s of sockets) {
    if (s.data?.role === 'admin') {
      s.emit('live:participants', { sessionId, participants });
    }
  }
}

function emitToSession(sessionId, event, payload) {
  if (!liveNamespace) return;
  liveNamespace.to(buildSessionRoom(sessionId)).emit(event, payload);
}

async function emitToAdmins(sessionId, event, payload) {
  if (!liveNamespace) return;
  const sockets = await liveNamespace.in(buildSessionRoom(sessionId)).fetchSockets();
  for (const s of sockets) {
    if (s.data?.role === 'admin') {
      s.emit(event, payload);
    }
  }
}

function initWebRtcSignaling(httpServer) {
  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        const isAllowedVercel =
          origin && /^https:\/\/(dhakshita-computer-center|dcc-)[\w-]*\.vercel\.app$/i.test(origin);
        if (
          !origin ||
          env.corsOrigins.includes('*') ||
          env.corsOrigins.includes(origin) ||
          isAllowedVercel ||
          env.nodeEnv === 'development'
        ) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    },
  });

  liveNamespace = io.of('/live');

  liveNamespace.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '').trim();

      if (!token) {
        return next(new Error('Authentication token missing'));
      }

      const decoded = jwt.verify(token, env.jwtSecret);
      const user = await User.findById(decoded.sub);
      if (!user || !user.isActive) {
        return next(new Error('User unauthorized or inactive'));
      }

      socket.data.user = {
        id: user._id.toString(),
        role: user.role,
        fullName: user.fullName,
        mobile: user.mobile,
      };
      return next();
    } catch (err) {
      return next(new Error('Invalid authentication token'));
    }
  });

  liveNamespace.on('connection', (socket) => {
    const { id: userId, role, fullName, mobile } = socket.data.user;

    socket.on('live:join', async ({ sessionId, peerId } = {}) => {
      try {
        if (!sessionId) return;
        const session = await LiveSession.findById(sessionId);
        if (!session || session.status !== 'live') {
          socket.emit('live:error', { message: 'Live session is not active' });
          return;
        }

        const effectivePeerId =
          role === 'admin' ? 'admin' : String(peerId || `student-${userId}`).trim();

        socket.data.role = role;
        socket.data.sessionId = sessionId;
        socket.data.peerId = effectivePeerId;
        socket.join(buildSessionRoom(sessionId));

        if (role === 'student') {
          await LiveSessionParticipant.findOneAndUpdate(
            { session: sessionId, user: userId, peerId: effectivePeerId },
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

          await emitToAdmins(sessionId, 'live:viewer-joined', {
            sessionId,
            peerId: effectivePeerId,
            userId,
            fullName,
            mobile,
          });
          await broadcastParticipantsToAdmins(sessionId);
        } else if (role === 'admin') {
          const participants = await getConnectedParticipantsList(sessionId);
          socket.emit('live:participants', { sessionId, participants });
          for (const participant of participants) {
            socket.emit('live:viewer-joined', {
              sessionId,
              peerId: participant.peerId,
              userId: participant.userId,
              fullName: participant.fullName,
              mobile: participant.mobile,
            });
          }
        }
      } catch (err) {
        socket.emit('live:error', { message: err.message || 'Failed to join live room' });
      }
    });

    socket.on('live:offer', async ({ sessionId, toPeerId, sdp, streamMeta } = {}) => {
      if (role !== 'admin' || !sessionId || !toPeerId || !sdp) return;
      const sockets = await liveNamespace.in(buildSessionRoom(sessionId)).fetchSockets();
      for (const s of sockets) {
        if (s.data?.peerId === toPeerId) {
          s.emit('live:offer', { sessionId, fromPeerId: 'admin', sdp, streamMeta });
        }
      }
    });

    socket.on('live:answer', async ({ sessionId, sdp } = {}) => {
      if (role !== 'student' || !sessionId || !sdp) return;
      await emitToAdmins(sessionId, 'live:answer', {
        sessionId,
        fromPeerId: socket.data.peerId,
        sdp,
      });
    });

    socket.on('live:ice-candidate', async ({ sessionId, toPeerId, candidate } = {}) => {
      if (!sessionId || !candidate) return;
      if (role === 'admin') {
        if (!toPeerId) return;
        const sockets = await liveNamespace.in(buildSessionRoom(sessionId)).fetchSockets();
        for (const s of sockets) {
          if (s.data?.peerId === toPeerId) {
            s.emit('live:ice-candidate', {
              sessionId,
              fromPeerId: 'admin',
              candidate,
            });
          }
        }
      } else {
        await emitToAdmins(sessionId, 'live:ice-candidate', {
          sessionId,
          fromPeerId: socket.data.peerId,
          candidate,
        });
      }
    });

    socket.on(
      'live:media-state',
      async ({ sessionId, webcamEnabled, micEnabled, screenShareEnabled, streamMeta } = {}) => {
        if (role !== 'admin' || !sessionId) return;
        const update = {};
        if (typeof webcamEnabled === 'boolean') update.webcamEnabled = webcamEnabled;
        if (typeof micEnabled === 'boolean') update.micEnabled = micEnabled;
        if (typeof screenShareEnabled === 'boolean') update.screenShareEnabled = screenShareEnabled;
        if (streamMeta && typeof streamMeta === 'object') {
          update.streamMeta = {
            cameraStreamId: String(streamMeta.cameraStreamId || ''),
            screenStreamId: String(streamMeta.screenStreamId || ''),
          };
        }
        await LiveSession.findByIdAndUpdate(sessionId, { $set: update });
        emitToSession(sessionId, 'live:media-state', {
          sessionId,
          ...update,
        });
      }
    );

    const handleLeave = async () => {
      const { sessionId, peerId } = socket.data;
      if (!sessionId) return;
      socket.leave(buildSessionRoom(sessionId));

      if (role === 'student' && peerId) {
        await LiveSessionParticipant.findOneAndUpdate(
          { session: sessionId, user: userId, peerId },
          { $set: { isConnected: false, leftAt: new Date() } }
        );
        await emitToAdmins(sessionId, 'live:viewer-left', { sessionId, peerId });
        await broadcastParticipantsToAdmins(sessionId);
      }

      socket.data.sessionId = null;
      socket.data.peerId = null;
    };

    socket.on('live:leave', handleLeave);
    socket.on('disconnect', handleLeave);
  });

  return io;
}

module.exports = {
  initWebRtcSignaling,
  emitToSession,
  emitToAdmins,
  getConnectedParticipantsList,
  broadcastParticipantsToAdmins,
};
