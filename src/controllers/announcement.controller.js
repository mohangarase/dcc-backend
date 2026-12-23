const Announcement = require('../models/Announcement');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const listAnnouncements = asyncHandler(async (_req, res) => {
  const announcements = await Announcement.find({ isActive: true })
    .populate('createdBy', 'fullName')
    .sort({ isPinned: -1, createdAt: -1 })
    .lean();

  return ApiResponse.success(res, { data: announcements });
});

module.exports = { listAnnouncements };
