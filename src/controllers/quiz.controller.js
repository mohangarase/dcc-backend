const Category = require('../models/Category');
const Quiz = require('../models/Quiz');
const Question = require('../models/Question');
const QuizAttempt = require('../models/QuizAttempt');
const Result = require('../models/Result');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { gradeAndFinalizeAttempt } = require('../services/scoring.service');
const { notifyUser } = require('../services/notification.service');

const listCategories = asyncHandler(async (_req, res) => {
  const categories = await Category.find({ isActive: true }).sort({ order: 1, name: 1 }).lean();
  const counts = await Quiz.aggregate([
    { $match: { isPublished: true } },
    { $group: { _id: '$categoryId', quizCount: { $sum: 1 } } },
  ]);

  const countMap = new Map(counts.map((c) => [String(c._id), c.quizCount]));
  const data = categories.map((cat) => ({
    ...cat,
    quizCount: countMap.get(String(cat._id)) || 0,
  }));

  return ApiResponse.success(res, { data });
});

const listQuizzes = asyncHandler(async (req, res) => {
  const { categoryId, search } = req.query;
  const filter = { isPublished: true };

  if (categoryId) {
    filter.categoryId = categoryId;
  }
  if (search && search.trim()) {
    filter.title = { $regex: search.trim(), $options: 'i' };
  }

  const quizzes = await Quiz.find(filter)
    .populate('categoryId', 'name slug icon colorHex')
    .sort({ createdAt: -1 })
    .lean();

  const attempts = await QuizAttempt.find({
    studentId: req.user.id,
    quizId: { $in: quizzes.map((q) => q._id) },
  }).lean();

  const results = await Result.find({
    studentId: req.user.id,
    quizId: { $in: quizzes.map((q) => q._id) },
  })
    .select('_id quizId obtainedMarks totalMarks percentage isPassed')
    .lean();

  const attemptMap = new Map(attempts.map((a) => [String(a.quizId), a]));
  const resultMap = new Map(results.map((r) => [String(r.quizId), r]));

  const data = quizzes.map((quiz) => {
    const attempt = attemptMap.get(String(quiz._id));
    const result = resultMap.get(String(quiz._id));
    return {
      ...quiz,
      attemptStatus: attempt ? attempt.status : 'not_started',
      resultSummary: result || null,
    };
  });

  return ApiResponse.success(res, { data });
});

const getQuizById = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findOne({ _id: req.params.id, isPublished: true })
    .populate('categoryId', 'name slug icon colorHex')
    .lean();

  if (!quiz) {
    throw new ApiError(404, 'Quiz not found or not published');
  }

  const attempt = await QuizAttempt.findOne({
    quizId: quiz._id,
    studentId: req.user.id,
  }).lean();

  const result = attempt
    ? await Result.findOne({ attemptId: attempt._id }).select('-questionReviews').lean()
    : null;

  return ApiResponse.success(res, {
    data: {
      ...quiz,
      attemptStatus: attempt ? attempt.status : 'not_started',
      resultSummary: result || null,
    },
  });
});

const startQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findOne({ _id: req.params.id, isPublished: true }).populate(
    'categoryId',
    'name slug'
  );

  if (!quiz) {
    throw new ApiError(404, 'Quiz not found or not published');
  }

  // Strictly exclude correctOptionIndex and explanation before submission
  const questions = await Question.find({ quizId: quiz._id })
    .select('_id quizId questionText options marks order')
    .sort({ order: 1, createdAt: 1 })
    .lean();

  if (!questions.length) {
    throw new ApiError(400, 'This quiz currently has no questions');
  }

  let attempt = await QuizAttempt.findOne({
    quizId: quiz._id,
    studentId: req.user.id,
  });

  if (attempt && attempt.status !== 'in_progress') {
    throw new ApiError(409, 'You have already completed this quiz');
  }

  const now = new Date();

  if (!attempt) {
    const expiresAt = new Date(now.getTime() + quiz.durationMinutes * 60 * 1000);
    attempt = await QuizAttempt.create({
      quizId: quiz._id,
      studentId: req.user.id,
      status: 'in_progress',
      startedAt: now,
      expiresAt,
      answers: [],
    });
  } else if (now.getTime() > attempt.expiresAt.getTime()) {
    // Auto-finalize expired in-progress attempt so student sees final result cleanly
    const result = await gradeAndFinalizeAttempt({
      attempt,
      quiz,
      submittedAnswers: attempt.answers,
      autoSubmitted: true,
    });
    return ApiResponse.success(res, {
      message: 'Quiz time expired and was automatically submitted',
      data: {
        expired: true,
        resultId: result._id,
      },
    });
  }

  const remainingSeconds = Math.max(0, Math.floor((attempt.expiresAt.getTime() - now.getTime()) / 1000));

  return ApiResponse.success(res, {
    message: 'Quiz started',
    data: {
      attemptId: attempt._id,
      quiz: {
        _id: quiz._id,
        title: quiz.title,
        description: quiz.description,
        instructions: quiz.instructions,
        categoryId: quiz.categoryId,
        totalQuestions: questions.length,
        totalMarks: quiz.totalMarks,
        passingMarks: quiz.passingMarks,
        durationMinutes: quiz.durationMinutes,
      },
      startedAt: attempt.startedAt,
      expiresAt: attempt.expiresAt,
      remainingSeconds,
      savedAnswers: attempt.answers,
      questions,
    },
  });
});

const submitQuiz = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id);
  if (!quiz) {
    throw new ApiError(404, 'Quiz not found');
  }

  const attempt = await QuizAttempt.findOne({
    quizId: quiz._id,
    studentId: req.user.id,
  });

  if (!attempt) {
    throw new ApiError(400, 'You must start the quiz before submitting');
  }

  const { answers = [], autoSubmitted = false } = req.body;

  const result = await gradeAndFinalizeAttempt({
    attempt,
    quiz,
    submittedAnswers: Array.isArray(answers) ? answers : [],
    autoSubmitted: Boolean(autoSubmitted),
  });

  await notifyUser({
    userId: req.user.id,
    title: `Quiz Result: ${quiz.title}`,
    body: `You scored ${result.obtainedMarks}/${result.totalMarks} (${result.percentage}%). Status: ${
      result.isPassed ? 'Passed' : 'Needs Improvement'
    }.`,
    type: 'result',
    referenceId: result._id,
  });

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Quiz submitted successfully',
    data: result,
  });
});

const getQuizLeaderboard = asyncHandler(async (req, res) => {
  const quiz = await Quiz.findById(req.params.id).select('title totalMarks passingMarks').lean();
  if (!quiz) {
    throw new ApiError(404, 'Quiz not found');
  }

  const topResults = await Result.find({ quizId: quiz._id })
    .populate('studentId', 'fullName profilePhoto')
    .sort({ obtainedMarks: -1, timeTakenSeconds: 1, submittedAt: 1 })
    .limit(50)
    .lean();

  const entries = topResults.map((entry, index) => ({
    rank: index + 1,
    studentId: entry.studentId?._id,
    studentName: entry.studentId?.fullName || 'Student',
    profilePhoto: entry.studentId?.profilePhoto || '',
    obtainedMarks: entry.obtainedMarks,
    totalMarks: entry.totalMarks,
    percentage: entry.percentage,
    timeTakenSeconds: entry.timeTakenSeconds,
    isPassed: entry.isPassed,
    isCurrentUser: String(entry.studentId?._id) === req.user.id,
  }));

  return ApiResponse.success(res, {
    data: {
      quiz,
      leaderboard: entries,
    },
  });
});

const getGlobalLeaderboard = asyncHandler(async (req, res) => {
  const aggregated = await Result.aggregate([
    {
      $group: {
        _id: '$studentId',
        quizzesCompleted: { $sum: 1 },
        totalObtainedMarks: { $sum: '$obtainedMarks' },
        totalPossibleMarks: { $sum: '$totalMarks' },
        averagePercentage: { $avg: '$percentage' },
        bestPercentage: { $max: '$percentage' },
      },
    },
    { $sort: { totalObtainedMarks: -1, averagePercentage: -1 } },
    { $limit: 50 },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'student',
      },
    },
    { $unwind: '$student' },
    { $match: { 'student.isActive': true } },
  ]);

  const data = aggregated.map((item, idx) => ({
    rank: idx + 1,
    studentId: item._id,
    studentName: item.student.fullName,
    profilePhoto: item.student.profilePhoto || '',
    quizzesCompleted: item.quizzesCompleted,
    totalObtainedMarks: item.totalObtainedMarks,
    averagePercentage: Number((item.averagePercentage || 0).toFixed(2)),
    bestPercentage: Number((item.bestPercentage || 0).toFixed(2)),
    isCurrentUser: String(item._id) === req.user.id,
  }));

  return ApiResponse.success(res, { data });
});

module.exports = {
  listCategories,
  listQuizzes,
  getQuizById,
  startQuiz,
  submitQuiz,
  getQuizLeaderboard,
  getGlobalLeaderboard,
};
