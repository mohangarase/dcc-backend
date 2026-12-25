const express = require('express');
const { body } = require('express-validator');
const adminController = require('../controllers/admin.controller');
const liveSessionController = require('../controllers/liveSession.controller');
const videoController = require('../controllers/video.controller');
const settingsController = require('../controllers/settings.controller');
const instituteController = require('../controllers/institute.controller');
const verifyJWT = require('../middlewares/auth.middleware');
const requireRole = require('../middlewares/role.middleware');
const validateRequest = require('../middlewares/validate.middleware');
const { uploadMaterialPdf } = require('../config/multer');

const router = express.Router();

router.use(verifyJWT, requireRole('admin'));

// Dashboard
router.get('/dashboard', adminController.getAdminDashboard);

// Students
router.get('/students', adminController.listStudents);
router.post(
  '/students',
  [
    body('fullName').trim().isLength({ min: 2, max: 80 }).withMessage('Full name must be 2-80 characters'),
    body('mobile').trim().matches(/^\d{10}$/).withMessage('Valid 10-digit mobile number required'),
    body('password').isLength({ min: 6, max: 64 }).withMessage('Password must be at least 6 characters'),
  ],
  validateRequest,
  adminController.createStudent
);
router.get('/students/:id', adminController.getStudentDetails);
router.patch(
  '/students/:id/status',
  [body('isActive').isBoolean().withMessage('isActive must be a boolean')],
  validateRequest,
  adminController.updateStudentStatus
);
router.delete('/students/:id', adminController.deleteStudent);

// Categories
router.get('/categories', adminController.listCategories);
router.post(
  '/categories',
  [body('name').trim().notEmpty().withMessage('Category name is required')],
  validateRequest,
  adminController.createCategory
);
router.put('/categories/:id', adminController.updateCategory);
router.delete('/categories/:id', adminController.deleteCategory);

// Quizzes
router.get('/quizzes', adminController.listQuizzes);
router.post(
  '/quizzes',
  [
    body('title').trim().notEmpty().withMessage('Quiz title is required'),
    body('description').trim().notEmpty().withMessage('Quiz description is required'),
    body('categoryId').notEmpty().withMessage('Category is required'),
    body('durationMinutes').isInt({ min: 1, max: 180 }).withMessage('Duration must be 1–180 minutes'),
    body('passingMarks').isInt({ min: 0 }).withMessage('Passing marks must be 0 or greater'),
  ],
  validateRequest,
  adminController.createQuiz
);
router.put('/quizzes/:id', adminController.updateQuiz);
router.patch('/quizzes/:id/publish', adminController.togglePublishQuiz);
router.delete('/quizzes/:id', adminController.deleteQuiz);

// Questions
router.get('/quizzes/:id/questions', adminController.listQuizQuestions);
router.post(
  '/quizzes/:id/questions',
  [
    body('questionText').trim().notEmpty().withMessage('Question text is required'),
    body('options').isArray({ min: 4, max: 4 }).withMessage('Exactly 4 options are required'),
    body('correctOptionIndex')
      .isInt({ min: 0, max: 3 })
      .withMessage('correctOptionIndex must be between 0 and 3'),
    body('marks').optional().isInt({ min: 1 }).withMessage('Marks must be at least 1'),
  ],
  validateRequest,
  adminController.addQuestion
);
router.put('/quizzes/:id/questions/:questionId', adminController.updateQuestion);
router.delete('/quizzes/:id/questions/:questionId', adminController.deleteQuestion);

// Results & Export
router.get('/results', adminController.listResults);
router.delete('/results/:id', adminController.deleteResult);
router.get('/results/export', adminController.exportResults);

// Study Materials
router.get('/study-materials', adminController.listStudyMaterials);
router.post(
  '/study-materials',
  uploadMaterialPdf.single('file'),
  [
    body('title').trim().notEmpty().withMessage('Material title is required'),
    body('categoryId').notEmpty().withMessage('Category is required'),
  ],
  validateRequest,
  adminController.createStudyMaterial
);
router.put('/study-materials/:id', uploadMaterialPdf.single('file'), adminController.updateStudyMaterial);
router.delete('/study-materials/:id', adminController.deleteStudyMaterial);

// Announcements
router.get('/announcements', adminController.listAnnouncements);
router.post(
  '/announcements',
  [
    body('title').trim().notEmpty().withMessage('Announcement title is required'),
    body('message').trim().notEmpty().withMessage('Announcement message is required'),
  ],
  validateRequest,
  adminController.createAnnouncement
);
router.put('/announcements/:id', adminController.updateAnnouncement);
router.delete('/announcements/:id', adminController.deleteAnnouncement);

// Typing Practice & Reports
router.get('/typing/paragraphs', adminController.listTypingParagraphs);
router.post(
  '/typing/paragraphs',
  [
    body('title').trim().notEmpty().withMessage('Paragraph title is required'),
    body('content')
      .trim()
      .isLength({ min: 50 })
      .withMessage('Paragraph content must be at least 50 characters'),
  ],
  validateRequest,
  adminController.createTypingParagraph
);
router.put('/typing/paragraphs/:id', adminController.updateTypingParagraph);
router.delete('/typing/paragraphs/:id', adminController.deleteTypingParagraph);
router.get('/typing/results', adminController.listTypingResults);
router.delete('/typing/results/:id', adminController.deleteTypingResult);
router.get('/typing/results/export', adminController.exportTypingResults);

// Live Classroom (WebRTC)
router.get('/live-sessions', liveSessionController.listAdminLiveSessions);
router.post(
  '/live-sessions/start',
  [body('title').optional().trim().isLength({ min: 2, max: 140 }).withMessage('Title must be 2-140 characters')],
  validateRequest,
  liveSessionController.startLiveSession
);
router.post('/live-sessions/:id/stop', liveSessionController.stopLiveSession);
router.patch('/live-sessions/:id/media-state', liveSessionController.updateMediaState);
router.get('/live-sessions/:id/participants', liveSessionController.getSessionParticipants);
router.delete('/live-sessions/:id', liveSessionController.deleteLiveSession);

// YouTube Video Lectures (Category-wise)
router.get('/videos', videoController.adminListVideos);
router.post(
  '/videos',
  [
    body('title').trim().notEmpty().withMessage('Video title is required'),
    body('categoryId').trim().notEmpty().withMessage('Category is required'),
    body('youtubeUrl').trim().notEmpty().withMessage('YouTube video URL is required'),
  ],
  validateRequest,
  videoController.adminCreateVideo
);
router.put('/videos/:id', videoController.adminUpdateVideo);
router.delete('/videos/:id', videoController.adminDeleteVideo);

// Center Contact & Support Settings
router.get('/settings', settingsController.getPublicSettings);
router.put(
  '/settings',
  [
    body('callNumber').trim().notEmpty().withMessage('Call number is required'),
    body('whatsappNumber').trim().notEmpty().withMessage('WhatsApp number is required'),
  ],
  validateRequest,
  settingsController.adminUpdateSettings
);

// Courses (MP CPCT, DCA, PGDCA & Configurable Programs)
router.get('/courses', instituteController.adminListCourses);
router.post(
  '/courses',
  [
    body('title').trim().notEmpty().withMessage('Course title is required'),
    body('durationLabel').trim().notEmpty().withMessage('Duration is required'),
  ],
  validateRequest,
  instituteController.adminCreateCourse
);
router.put('/courses/:id', instituteController.adminUpdateCourse);
router.delete('/courses/:id', instituteController.adminDeleteCourse);

// Batches & Seat Capacity
router.get('/batches', instituteController.adminListBatches);
router.post(
  '/batches',
  [
    body('courseId').trim().notEmpty().withMessage('Course is required'),
    body('name').trim().notEmpty().withMessage('Batch name is required'),
    body('startDate').notEmpty().withMessage('Start date is required'),
    body('timing').trim().notEmpty().withMessage('Timing is required'),
  ],
  validateRequest,
  instituteController.adminCreateBatch
);
router.put('/batches/:id', instituteController.adminUpdateBatch);
router.delete('/batches/:id', instituteController.adminDeleteBatch);

// Online Admissions Review & Approval
router.get('/admissions', instituteController.adminListAdmissions);
router.patch(
  '/admissions/:id/status',
  [
    body('status')
      .isIn(['pending', 'under_review', 'approved', 'rejected', 'cancelled'])
      .withMessage('Invalid admission status'),
  ],
  validateRequest,
  instituteController.adminUpdateAdmissionStatus
);
router.delete('/admissions/:id', instituteController.adminDeleteAdmission);

module.exports = router;
