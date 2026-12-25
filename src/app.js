const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { uploadsRoot } = require('./config/multer');
const verifyJWT = require('./middlewares/auth.middleware');
const quizController = require('./controllers/quiz.controller');
const settingsController = require('./controllers/settings.controller');
const { notFoundHandler, errorHandler } = require('./middlewares/error.middleware');

const authRoutes = require('./routes/auth.routes');
const studentRoutes = require('./routes/student.routes');
const quizRoutes = require('./routes/quiz.routes');
const resultRoutes = require('./routes/result.routes');
const materialRoutes = require('./routes/material.routes');
const announcementRoutes = require('./routes/announcement.routes');
const notificationRoutes = require('./routes/notification.routes');
const typingRoutes = require('./routes/typing.routes');
const liveSessionRoutes = require('./routes/liveSession.routes');
const videoRoutes = require('./routes/video.routes');
const publicRoutes = require('./routes/public.routes');
const adminRoutes = require('./routes/admin.routes');

const app = express();
app.set('trust proxy', 1);

app.use(
  helmet({
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  })
);
app.use(
  cors({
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
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(morgan(env.nodeEnv === 'production' ? 'combined' : 'dev'));

app.use('/uploads', express.static(uploadsRoot));

app.get('/', (_req, res) => {
  res.json({
    success: true,
    service: 'DCC Backend API',
    health: '/api/health',
  });
});

app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'DCC Backend API',
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.get('/api/categories', verifyJWT, quizController.listCategories);
app.get('/api/leaderboard', verifyJWT, quizController.getGlobalLeaderboard);
app.get('/api/settings', settingsController.getPublicSettings);
app.use('/api/public', publicRoutes);
app.use('/api/quizzes', quizRoutes);
app.use('/api/results', resultRoutes);
app.use('/api/study-materials', materialRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/typing', typingRoutes);
app.use('/api/live-sessions', liveSessionRoutes);
app.use('/api/videos', videoRoutes);
app.use('/api/admin', adminRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
