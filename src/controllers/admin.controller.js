const fs = require('fs');
const path = require('path');
const bcrypt = require('bcrypt');
const User = require('../models/User');
const Category = require('../models/Category');
const Quiz = require('../models/Quiz');
const Question = require('../models/Question');
const QuizAttempt = require('../models/QuizAttempt');
const Result = require('../models/Result');
const StudyMaterial = require('../models/StudyMaterial');
const Announcement = require('../models/Announcement');
const TypingParagraph = require('../models/TypingParagraph');
const TypingResult = require('../models/TypingResult');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const Admission = require('../models/Admission');
const VideoLecture = require('../models/VideoLecture');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { syncQuizTotals } = require('../services/scoring.service');
const { notifyAllActiveStudents } = require('../services/notification.service');
const { deleteStudentCascade } = require('../services/cleanup.service');
const {
  buildResultsCsv,
  buildResultsExcelBuffer,
  buildTypingResultsCsv,
  buildTypingResultsExcelBuffer,
} = require('../services/export.service');
const { uploadsRoot } = require('../config/multer');

function safeRemoveFile(fileUrl) {
  if (!fileUrl || !fileUrl.startsWith('/uploads/')) return;
  const relativePath = fileUrl.replace('/uploads/', '');
  const fullPath = path.join(uploadsRoot, relativePath);
  if (fs.existsSync(fullPath)) {
    fs.unlink(fullPath, () => {});
  }
}

function slugify(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ==================== DASHBOARD ====================
const getAdminDashboard = asyncHandler(async (_req, res) => {
  const [
    totalStudents,
    activeStudents,
    totalQuizzes,
    publishedQuizzes,
    totalResults,
    passedResults,
    totalMaterials,
    totalAnnouncements,
    totalCourses,
    activeBatchDocs,
    pendingAdmissions,
    totalVideos,
    recentResults,
  ] = await Promise.all([
    User.countDocuments({ role: 'student' }),
    User.countDocuments({ role: 'student', isActive: true }),
    Quiz.countDocuments(),
    Quiz.countDocuments({ isPublished: true }),
    Result.countDocuments(),
    Result.countDocuments({ isPassed: true }),
    StudyMaterial.countDocuments(),
    Announcement.countDocuments({ isActive: true }),
    Course.countDocuments({ isPublished: true }),
    Batch.find({ status: { $in: ['upcoming', 'active'] } }).select('maxCapacity enrolledCount').lean(),
    Admission.countDocuments({ status: { $in: ['pending', 'under_review'] } }),
    VideoLecture.countDocuments({ isActive: true }),
    Result.find()
      .populate('studentId', 'fullName mobile')
      .populate('quizId', 'title totalMarks')
      .select('-questionReviews')
      .sort({ submittedAt: -1 })
      .limit(8)
      .lean(),
  ]);

  const activeBatches = activeBatchDocs.length;
  const availableSeats = activeBatchDocs.reduce(
    (sum, b) => sum + Math.max(0, (b.maxCapacity || 0) - (b.enrolledCount || 0)),
    0
  );
  const passRate = totalResults > 0 ? Number(((passedResults / totalResults) * 100).toFixed(1)) : 0;

  return ApiResponse.success(res, {
    data: {
      stats: {
        totalStudents,
        activeStudents,
        totalQuizzes,
        publishedQuizzes,
        totalResults,
        passRate,
        totalMaterials,
        totalAnnouncements,
        totalCourses,
        activeBatches,
        availableSeats,
        pendingAdmissions,
        totalVideos,
      },
      recentResults,
    },
  });
});

// ==================== STUDENTS ====================
const listStudents = asyncHandler(async (req, res) => {
  const { search, status } = req.query;
  const filter = { role: 'student' };

  if (status === 'active') filter.isActive = true;
  if (status === 'inactive') filter.isActive = false;

  if (search && search.trim()) {
    const regex = { $regex: search.trim(), $options: 'i' };
    filter.$or = [{ fullName: regex }, { mobile: regex }];
  }

  const students = await User.find(filter).sort({ createdAt: -1 }).lean();

  const statsAgg = await Result.aggregate([
    { $match: { studentId: { $in: students.map((s) => s._id) } } },
    {
      $group: {
        _id: '$studentId',
        attemptsCount: { $sum: 1 },
        averagePercentage: { $avg: '$percentage' },
      },
    },
  ]);

  const statsMap = new Map(statsAgg.map((s) => [String(s._id), s]));

  const data = students.map((s) => {
    const st = statsMap.get(String(s._id));
    return {
      ...s,
      attemptsCount: st ? st.attemptsCount : 0,
      averagePercentage: st ? Number((st.averagePercentage || 0).toFixed(2)) : 0,
    };
  });

  return ApiResponse.success(res, { data });
});

const getStudentDetails = asyncHandler(async (req, res) => {
  const student = await User.findOne({ _id: req.params.id, role: 'student' }).lean();
  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  const results = await Result.find({ studentId: student._id })
    .populate('quizId', 'title totalMarks passingMarks')
    .select('-questionReviews')
    .sort({ submittedAt: -1 })
    .lean();

  return ApiResponse.success(res, {
    data: {
      student,
      results,
    },
  });
});

const updateStudentStatus = asyncHandler(async (req, res) => {
  const { isActive } = req.body;
  const student = await User.findOneAndUpdate(
    { _id: req.params.id, role: 'student' },
    { isActive: Boolean(isActive) },
    { new: true }
  );

  if (!student) {
    throw new ApiError(404, 'Student not found');
  }

  return ApiResponse.success(res, {
    message: `Student account ${student.isActive ? 'activated' : 'deactivated'}`,
    data: student,
  });
});

const createStudent = asyncHandler(async (req, res) => {
  const { fullName, mobile, password } = req.body;
  const existing = await User.findOne({ mobile: mobile.trim() });
  if (existing) {
    throw new ApiError(409, 'An account with this mobile number already exists');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const student = await User.create({
    fullName: fullName.trim(),
    mobile: mobile.trim(),
    passwordHash,
    role: 'student',
    isActive: true,
  });

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Student created successfully',
    data: {
      _id: student._id,
      fullName: student.fullName,
      mobile: student.mobile,
      role: student.role,
      isActive: student.isActive,
      createdAt: student.createdAt,
    },
  });
});

const deleteStudent = asyncHandler(async (req, res) => {
  await deleteStudentCascade(req.params.id);
  return ApiResponse.success(res, { message: 'Student account and records deleted permanently' });
});

// ==================== CATEGORIES ====================
const listCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find().sort({ order: 1, name: 1 }).lean();
  return ApiResponse.success(res, { data: categories });
});

const createCategory = asyncHandler(async (req, res) => {
  const { name, description, icon, colorHex, order, isActive } = req.body;
  const slug = slugify(name);

  const category = await Category.create({
    name: name.trim(),
    slug,
    description: description || '',
    icon: icon || 'computer',
    colorHex: colorHex || '#4F46E5',
    order: Number(order) || 0,
    isActive: isActive !== undefined ? Boolean(isActive) : true,
  });

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Category created successfully',
    data: category,
  });
});

const updateCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const { name, description, icon, colorHex, order, isActive } = req.body;
  if (name !== undefined) {
    category.name = name.trim();
    category.slug = slugify(name);
  }
  if (description !== undefined) category.description = description;
  if (icon !== undefined) category.icon = icon;
  if (colorHex !== undefined) category.colorHex = colorHex;
  if (order !== undefined) category.order = Number(order);
  if (isActive !== undefined) category.isActive = Boolean(isActive);

  await category.save();
  return ApiResponse.success(res, { message: 'Category updated', data: category });
});

const deleteCategory = asyncHandler(async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) {
    throw new ApiError(404, 'Category not found');
  }

  const quizzes = await Quiz.find({ categoryId: category._id }).select('_id').lean();
  const quizIds = quizzes.map((q) => q._id);
  const materials = await StudyMaterial.find({ categoryId: category._id }).lean();
  for (const m of materials) {
    safeRemoveFile(m.fileUrl);
  }

  await Promise.all([
    quizIds.length ? Question.deleteMany({ quizId: { $in: quizIds } }) : Promise.resolve(),
    quizIds.length ? QuizAttempt.deleteMany({ quizId: { $in: quizIds } }) : Promise.resolve(),
    quizIds.length ? Result.deleteMany({ quizId: { $in: quizIds } }) : Promise.resolve(),
    Quiz.deleteMany({ categoryId: category._id }),
    StudyMaterial.deleteMany({ categoryId: category._id }),
    VideoLecture.deleteMany({ categoryId: category._id }),
    Category.findByIdAndDelete(category._id),
  ]);

  return ApiResponse.success(res, {
    message: 'Category and linked quizzes, materials & videos deleted',
  });
});

// ==================== QUIZZES ====================
const listQuizzes = asyncHandler(async (req, res) => {
  const { categoryId, search } = req.query;
  const filter = {};
  if (categoryId) filter.categoryId = categoryId;
  if (search && search.trim()) {
    filter.title = { $regex: search.trim(), $options: 'i' };
  }

  const quizzes = await Quiz.find(filter)
    .populate('categoryId', 'name colorHex')
    .sort({ createdAt: -1 })
    .lean();

  return ApiResponse.success(res, { data: quizzes });
});

const createQuiz = asyncHandler(async (req, res) => {
  const { title, description, instructions, categoryId, passingMarks, durationMinutes, isPublished } = req.body;

  const category = await Category.findById(categoryId);
  if (!category) {
    throw new ApiError(404, 'Selected category not found');
  }

  const quiz = await Quiz.create({
    title: title.trim(),
    description: description.trim(),
    instructions: instructions?.trim() || undefined,
    categoryId,
    passingMarks: Number(passingMarks) || 0,
    durationMinutes: Number(durationMinutes),
    isPublished: Boolean(isPublished),
    createdBy: req.user.id,
  });

  const populated = await Quiz.findById(quiz._id).populate('categoryId', 'name colorHex');

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Quiz created successfully',
    data: populated,
  });
});

const updateQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    throw new ApiError(404, 'Quiz not found');
  }

  const { title, description, instructions, categoryId, passingMarks, durationMinutes } = req.body;

  if (categoryId) {
    const category = await Category.findById(categoryId);
    if (!category) throw new ApiError(404, 'Selected category not found');
    quiz.categoryId = categoryId;
  }
  if (title !== undefined) quiz.title = title.trim();
  if (description !== undefined) quiz.description = description.trim();
  if (instructions !== undefined) quiz.instructions = instructions.trim();
  if (durationMinutes !== undefined) quiz.durationMinutes = Number(durationMinutes);
  if (passingMarks !== undefined) {
    const parsedPassing = Number(passingMarks);
    if (quiz.totalMarks > 0 && parsedPassing > quiz.totalMarks) {
      throw new ApiError(400, `Passing marks cannot exceed total marks (${quiz.totalMarks})`);
    }
    quiz.passingMarks = parsedPassing;
  }

  await quiz.save();
  const populated = await Quiz.findById(quiz._id).populate('categoryId', 'name colorHex');

  return ApiResponse.success(res, {
    message: 'Quiz updated successfully',
    data: populated,
  });
});

const togglePublishQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    throw new ApiError(404, 'Quiz not found');
  }

  const nextState = req.body.isPublished !== undefined ? Boolean(req.body.isPublished) : !quiz.isPublished;
  if (nextState && quiz.totalQuestions === 0) {
    throw new ApiError(400, 'Add at least 1 question before publishing this quiz');
  }

  const wasPublished = quiz.isPublished;
  quiz.isPublished = nextState;
  await quiz.save();

  if (!wasPublished && nextState) {
    await notifyAllActiveStudents({
      title: `New Quiz Available: ${quiz.title}`,
      body: `A new quiz (${quiz.totalQuestions} questions, ${quiz.durationMinutes} mins) is now live!`,
      type: 'new_quiz',
      referenceId: quiz._id,
    });
  }

  return ApiResponse.success(res, {
    message: `Quiz ${quiz.isPublished ? 'published' : 'unpublished'} successfully`,
    data: quiz,
  });
});

const deleteQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    throw new ApiError(404, 'Quiz not found');
  }

  await Promise.all([
    Question.deleteMany({ quizId: quiz._id }),
    QuizAttempt.deleteMany({ quizId: quiz._id }),
    Result.deleteMany({ quizId: quiz._id }),
    Quiz.findByIdAndDelete(quiz._id),
  ]);

  return ApiResponse.success(res, { message: 'Quiz and related records deleted successfully' });
});

// ==================== QUESTIONS ====================
const listQuizQuestions = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id).populate('categoryId', 'name');
  if (!quiz) {
    throw new ApiError(404, 'Quiz not found');
  }

  const questions = await Question.find({ quizId: quiz._id }).sort({ order: 1, createdAt: 1 }).lean();
  return ApiResponse.success(res, { data: { quiz, questions } });
});

const addQuestion = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    throw new ApiError(404, 'Quiz not found');
  }

  const { questionText, options, correctOptionIndex, marks, explanation, order } = req.body;
  const count = await Question.countDocuments({ quizId: quiz._id });

  const question = await Question.create({
    quizId: quiz._id,
    questionText: questionText.trim(),
    options: options.map((o) => String(o).trim()),
    correctOptionIndex: Number(correctOptionIndex),
    marks: Number(marks) || 1,
    explanation: explanation ? explanation.trim() : '',
    order: order !== undefined ? Number(order) : count + 1,
  });

  const updatedQuiz = await syncQuizTotals(quiz._id);

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Question added successfully',
    data: { question, quiz: updatedQuiz },
  });
});

const updateQuestion = asyncHandler(async (req, res) => {
  const question = await Question.findOne({ _id: req.params.questionId, quizId: req.params.id });
  if (!question) {
    throw new ApiError(404, 'Question not found');
  }

  const { questionText, options, correctOptionIndex, marks, explanation, order } = req.body;
  if (questionText !== undefined) question.questionText = questionText.trim();
  if (options !== undefined) question.options = options.map((o) => String(o).trim());
  if (correctOptionIndex !== undefined) question.correctOptionIndex = Number(correctOptionIndex);
  if (marks !== undefined) question.marks = Number(marks);
  if (explanation !== undefined) question.explanation = explanation.trim();
  if (order !== undefined) question.order = Number(order);

  await question.save();
  const updatedQuiz = await syncQuizTotals(req.params.id);

  return ApiResponse.success(res, {
    message: 'Question updated successfully',
    data: { question, quiz: updatedQuiz },
  });
});

const deleteQuestion = asyncHandler(async (req, res) => {
  const question = await Question.findOneAndDelete({
    _id: req.params.questionId,
    quizId: req.params.id,
  });
  if (!question) {
    throw new ApiError(404, 'Question not found');
  }

  const updatedQuiz = await syncQuizTotals(req.params.id);

  return ApiResponse.success(res, {
    message: 'Question deleted successfully',
    data: { quiz: updatedQuiz },
  });
});

// ==================== RESULTS ====================
async function queryFilteredResults({ search, quizId, status }) {
  const filter = {};
  if (quizId) filter.quizId = quizId;
  if (status === 'passed') filter.isPassed = true;
  if (status === 'failed') filter.isPassed = false;

  let results = await Result.find(filter)
    .populate('studentId', 'fullName mobile profilePhoto')
    .populate({
      path: 'quizId',
      select: 'title totalMarks passingMarks categoryId',
      populate: { path: 'categoryId', select: 'name' },
    })
    .select('-questionReviews')
    .sort({ submittedAt: -1 })
    .lean();

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    results = results.filter(
      (r) =>
        r.studentId?.fullName?.toLowerCase().includes(q) ||
        r.studentId?.mobile?.includes(q) ||
        r.quizId?.title?.toLowerCase().includes(q)
    );
  }

  return results;
}

const listResults = asyncHandler(async (req, res) => {
  const results = await queryFilteredResults(req.query);
  return ApiResponse.success(res, { data: results });
});

const deleteResult = asyncHandler(async (req, res) => {
  const result = await Result.findByIdAndDelete(req.params.id);
  if (!result) {
    throw new ApiError(404, 'Result not found');
  }
  if (result.attemptId) {
    await QuizAttempt.findByIdAndDelete(result.attemptId);
  }
  return ApiResponse.success(res, { message: 'Result deleted successfully' });
});

const exportResults = asyncHandler(async (req, res) => {
  const format = (req.query.format || 'csv').toLowerCase();
  const results = await queryFilteredResults(req.query);

  if (format === 'xlsx' || format === 'excel') {
    const buffer = await buildResultsExcelBuffer(results);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="dcc-quiz-results.xlsx"');
    return res.send(Buffer.from(buffer));
  }

  const csv = buildResultsCsv(results);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="dcc-quiz-results.csv"');
  return res.send(csv);
});

// ==================== STUDY MATERIALS ====================
const listStudyMaterials = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.courseId) filter.courseId = req.query.courseId;
  if (req.query.categoryId) filter.categoryId = req.query.categoryId;

  const materials = await StudyMaterial.find(filter)
    .populate('categoryId', 'name colorHex')
    .populate('courseId', 'title shortName code programType')
    .populate('uploadedBy', 'fullName')
    .sort({ createdAt: -1 })
    .lean();

  return ApiResponse.success(res, { data: materials });
});

const createStudyMaterial = asyncHandler(async (req, res) => {
  if (!req.file) {
    throw new ApiError(400, 'PDF file is required');
  }

  const { title, description, categoryId, courseId, isActive } = req.body;
  const category = await Category.findById(categoryId);
  if (!category) {
    safeRemoveFile(`/uploads/materials/${req.file.filename}`);
    throw new ApiError(404, 'Selected category not found');
  }

  let resolvedCourseId = null;
  if (courseId && String(courseId).trim()) {
    const course = await Course.findById(String(courseId).trim());
    if (!course) {
      safeRemoveFile(`/uploads/materials/${req.file.filename}`);
      throw new ApiError(404, 'Selected course not found');
    }
    resolvedCourseId = course._id;
  }

  const material = await StudyMaterial.create({
    title: title.trim(),
    description: description ? description.trim() : '',
    categoryId,
    courseId: resolvedCourseId,
    fileUrl: `/uploads/materials/${req.file.filename}`,
    fileName: req.file.originalname,
    fileSizeBytes: req.file.size,
    uploadedBy: req.user.id,
    isActive: isActive !== undefined ? Boolean(isActive) : true,
  });

  const populated = await StudyMaterial.findById(material._id)
    .populate('categoryId', 'name colorHex')
    .populate('courseId', 'title shortName code programType');

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Study material uploaded successfully',
    data: populated,
  });
});

const updateStudyMaterial = asyncHandler(async (req, res) => {
  const material = await StudyMaterial.findById(req.params.id);
  if (!material) {
    if (req.file) safeRemoveFile(`/uploads/materials/${req.file.filename}`);
    throw new ApiError(404, 'Study material not found');
  }

  const { title, description, categoryId, courseId, isActive } = req.body;
  if (categoryId) {
    const category = await Category.findById(categoryId);
    if (!category) {
      if (req.file) safeRemoveFile(`/uploads/materials/${req.file.filename}`);
      throw new ApiError(404, 'Selected category not found');
    }
    material.categoryId = categoryId;
  }
  if (courseId !== undefined) {
    const rawCourseId = courseId ? String(courseId).trim() : '';
    if (!rawCourseId) {
      material.courseId = null;
    } else {
      const course = await Course.findById(rawCourseId);
      if (!course) {
        if (req.file) safeRemoveFile(`/uploads/materials/${req.file.filename}`);
        throw new ApiError(404, 'Selected course not found');
      }
      material.courseId = course._id;
    }
  }
  if (title !== undefined) material.title = title.trim();
  if (description !== undefined) material.description = description.trim();
  if (isActive !== undefined) material.isActive = Boolean(isActive);

  if (req.file) {
    safeRemoveFile(material.fileUrl);
    material.fileUrl = `/uploads/materials/${req.file.filename}`;
    material.fileName = req.file.originalname;
    material.fileSizeBytes = req.file.size;
  }

  await material.save();
  const populated = await StudyMaterial.findById(material._id)
    .populate('categoryId', 'name colorHex')
    .populate('courseId', 'title shortName code programType');

  return ApiResponse.success(res, {
    message: 'Study material updated successfully',
    data: populated,
  });
});

const deleteStudyMaterial = asyncHandler(async (req, res) => {
  const material = await StudyMaterial.findByIdAndDelete(req.params.id);
  if (!material) {
    throw new ApiError(404, 'Study material not found');
  }

  safeRemoveFile(material.fileUrl);
  return ApiResponse.success(res, { message: 'Study material deleted successfully' });
});

// ==================== ANNOUNCEMENTS ====================
const listAnnouncements = asyncHandler(async (_req, res) => {
  const announcements = await Announcement.find()
    .populate('createdBy', 'fullName')
    .sort({ isPinned: -1, createdAt: -1 })
    .lean();

  return ApiResponse.success(res, { data: announcements });
});

const createAnnouncement = asyncHandler(async (req, res) => {
  const { title, message, type, isPinned, isActive } = req.body;

  const announcement = await Announcement.create({
    title: title.trim(),
    message: message.trim(),
    type: type || 'general',
    isPinned: Boolean(isPinned),
    isActive: isActive !== undefined ? Boolean(isActive) : true,
    createdBy: req.user.id,
  });

  if (announcement.isActive) {
    await notifyAllActiveStudents({
      title: `Notice: ${announcement.title}`,
      body: announcement.message.slice(0, 140),
      type: 'announcement',
      referenceId: announcement._id,
    });
  }

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Announcement created successfully',
    data: announcement,
  });
});

const updateAnnouncement = asyncHandler(async (req, res) => {
  const announcement = await Announcement.findById(req.params.id);
  if (!announcement) {
    throw new ApiError(404, 'Announcement not found');
  }

  const { title, message, type, isPinned, isActive } = req.body;
  if (title !== undefined) announcement.title = title.trim();
  if (message !== undefined) announcement.message = message.trim();
  if (type !== undefined) announcement.type = type;
  if (isPinned !== undefined) announcement.isPinned = Boolean(isPinned);
  if (isActive !== undefined) announcement.isActive = Boolean(isActive);

  await announcement.save();

  return ApiResponse.success(res, {
    message: 'Announcement updated successfully',
    data: announcement,
  });
});

const deleteAnnouncement = asyncHandler(async (req, res) => {
  const deleted = await Announcement.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new ApiError(404, 'Announcement not found');
  }

  return ApiResponse.success(res, { message: 'Announcement deleted successfully' });
});

// ==================== TYPING PRACTICE & REPORTS ====================
const listTypingParagraphs = asyncHandler(async (_req, res) => {
  const paragraphs = await TypingParagraph.find().sort({ createdAt: -1 }).lean();
  return ApiResponse.success(res, { data: paragraphs });
});

const createTypingParagraph = asyncHandler(async (req, res) => {
  const { title, content, difficulty, language, category, isActive } = req.body;
  const paragraph = await TypingParagraph.create({
    title: title.trim(),
    content: content.trim(),
    difficulty: difficulty || 'medium',
    language: language || 'english',
    category: category?.trim() || 'General',
    isActive: isActive !== undefined ? Boolean(isActive) : true,
    createdBy: req.user.id,
  });

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Typing paragraph created successfully',
    data: paragraph,
  });
});

const updateTypingParagraph = asyncHandler(async (req, res) => {
  const paragraph = await TypingParagraph.findById(req.params.id);
  if (!paragraph) {
    throw new ApiError(404, 'Typing paragraph not found');
  }

  const { title, content, difficulty, language, category, isActive } = req.body;
  if (title !== undefined) paragraph.title = title.trim();
  if (content !== undefined) paragraph.content = content.trim();
  if (difficulty !== undefined) paragraph.difficulty = difficulty;
  if (language !== undefined) paragraph.language = language;
  if (category !== undefined) paragraph.category = category.trim();
  if (isActive !== undefined) paragraph.isActive = Boolean(isActive);

  await paragraph.save();
  return ApiResponse.success(res, {
    message: 'Typing paragraph updated successfully',
    data: paragraph,
  });
});

const deleteTypingParagraph = asyncHandler(async (req, res) => {
  const deleted = await TypingParagraph.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new ApiError(404, 'Typing paragraph not found');
  }
  await TypingResult.deleteMany({ paragraphId: deleted._id });
  return ApiResponse.success(res, { message: 'Typing paragraph deleted successfully' });
});

async function queryFilteredTypingResults({ search, paragraphId, durationMinutes, language }) {
  const filter = {};
  if (paragraphId) filter.paragraphId = paragraphId;
  if (durationMinutes) filter.durationMinutes = Number(durationMinutes);

  let results = await TypingResult.find(filter)
    .populate('studentId', 'fullName mobile')
    .populate('paragraphId', 'title language difficulty category')
    .sort({ submittedAt: -1 })
    .lean();

  if (language) {
    results = results.filter((r) => (r.paragraphId?.language || 'english') === language);
  }

  if (search && search.trim()) {
    const q = search.trim().toLowerCase();
    results = results.filter(
      (r) =>
        r.studentId?.fullName?.toLowerCase().includes(q) ||
        r.studentId?.mobile?.includes(q) ||
        r.paragraphId?.title?.toLowerCase().includes(q)
    );
  }

  return results;
}

const listTypingResults = asyncHandler(async (req, res) => {
  const results = await queryFilteredTypingResults(req.query);
  return ApiResponse.success(res, { data: results });
});

const deleteTypingResult = asyncHandler(async (req, res) => {
  const deleted = await TypingResult.findByIdAndDelete(req.params.id);
  if (!deleted) {
    throw new ApiError(404, 'Typing report not found');
  }
  return ApiResponse.success(res, { message: 'Typing report deleted successfully' });
});

const exportTypingResults = asyncHandler(async (req, res) => {
  const format = (req.query.format || 'csv').toLowerCase();
  const results = await queryFilteredTypingResults(req.query);

  if (format === 'xlsx' || format === 'excel') {
    const buffer = await buildTypingResultsExcelBuffer(results);
    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    );
    res.setHeader('Content-Disposition', 'attachment; filename="dcc-typing-reports.xlsx"');
    return res.send(Buffer.from(buffer));
  }

  const csv = buildTypingResultsCsv(results);
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="dcc-typing-reports.csv"');
  return res.send(csv);
});

module.exports = {
  getAdminDashboard,
  listStudents,
  createStudent,
  deleteStudent,
  getStudentDetails,
  updateStudentStatus,
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listQuizzes,
  createQuiz,
  updateQuiz,
  togglePublishQuiz,
  deleteQuiz,
  listQuizQuestions,
  addQuestion,
  updateQuestion,
  deleteQuestion,
  listResults,
  deleteResult,
  exportResults,
  listStudyMaterials,
  createStudyMaterial,
  updateStudyMaterial,
  deleteStudyMaterial,
  listAnnouncements,
  createAnnouncement,
  updateAnnouncement,
  deleteAnnouncement,
  listTypingParagraphs,
  createTypingParagraph,
  updateTypingParagraph,
  deleteTypingParagraph,
  listTypingResults,
  deleteTypingResult,
  exportTypingResults,
};
