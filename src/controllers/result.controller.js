const mongoose = require('mongoose');
const Result = require('../models/Result');
const Quiz = require('../models/Quiz');
const Announcement = require('../models/Announcement');
const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getStudentDashboard = asyncHandler(async (req, res) => {
  const studentObjectId = new mongoose.Types.ObjectId(req.user.id);

  const [
    totalQuizzes,
    resultAgg,
    recentResults,
    availableQuizzes,
    unreadNotificationsCount,
    recentAnnouncements,
  ] = await Promise.all([
    Quiz.countDocuments({ isPublished: true }),
    Result.aggregate([
      { $match: { studentId: studentObjectId } },
      {
        $group: {
          _id: null,
          completedQuizzes: { $sum: 1 },
          averageScore: { $avg: '$percentage' },
          bestScore: { $max: '$percentage' },
        },
      },
    ]),
    Result.find({ studentId: req.user.id })
      .populate('quizId', 'title durationMinutes totalMarks passingMarks')
      .select('-questionReviews')
      .sort({ submittedAt: -1 })
      .limit(5)
      .lean(),
    Quiz.find({ isPublished: true })
      .populate('categoryId', 'name slug icon colorHex')
      .sort({ createdAt: -1 })
      .limit(6)
      .lean(),
    Notification.countDocuments({ userId: req.user.id, isRead: false }),
    Announcement.find({ isActive: true })
      .sort({ isPinned: -1, createdAt: -1 })
      .limit(3)
      .lean(),
  ]);

  const stats = resultAgg[0] || {
    completedQuizzes: 0,
    averageScore: 0,
    bestScore: 0,
  };

  return ApiResponse.success(res, {
    data: {
      stats: {
        totalQuizzes,
        completedQuizzes: stats.completedQuizzes,
        averageScore: Number((stats.averageScore || 0).toFixed(2)),
        bestScore: Number((stats.bestScore || 0).toFixed(2)),
      },
      recentResults,
      availableQuizzes,
      unreadNotificationsCount,
      recentAnnouncements,
    },
  });
});

const listMyResults = asyncHandler(async (req, res) => {
  const results = await Result.find({ studentId: req.user.id })
    .populate({
      path: 'quizId',
      select: 'title categoryId totalMarks passingMarks durationMinutes',
      populate: { path: 'categoryId', select: 'name icon colorHex' },
    })
    .select('-questionReviews')
    .sort({ submittedAt: -1 })
    .lean();

  return ApiResponse.success(res, { data: results });
});

const getResultById = asyncHandler(async (req, res) => {
  const result = await Result.findById(req.params.id)
    .populate({
      path: 'quizId',
      select: 'title description categoryId totalMarks passingMarks durationMinutes',
      populate: { path: 'categoryId', select: 'name' },
    })
    .populate('studentId', 'fullName mobile profilePhoto')
    .lean();

  if (!result) {
    throw new ApiError(404, 'Result not found');
  }

  // Students can strictly view only their own results
  if (req.user.role !== 'admin' && String(result.studentId._id) !== req.user.id) {
    throw new ApiError(403, 'You are not authorized to view this result');
  }

  return ApiResponse.success(res, { data: result });
});

module.exports = {
  getStudentDashboard,
  listMyResults,
  getResultById,
};
