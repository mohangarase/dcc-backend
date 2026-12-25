const VideoLecture = require('../models/VideoLecture');
const Category = require('../models/Category');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

function extractYoutubeId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  const idPattern = /^[A-Za-z0-9_-]{11}$/;
  if (idPattern.test(trimmed)) return trimmed;

  try {
    const parsed = new URL(trimmed.startsWith('http') ? trimmed : `https://${trimmed}`);
    const host = parsed.hostname.replace(/^www\./i, '').toLowerCase();

    if (host === 'youtu.be') {
      const candidate = parsed.pathname.split('/').filter(Boolean)[0] || '';
      return idPattern.test(candidate) ? candidate : null;
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const vParam = parsed.searchParams.get('v');
      if (vParam && idPattern.test(vParam)) return vParam;

      const parts = parsed.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['embed', 'shorts', 'live', 'v'].includes(parts[0])) {
        return idPattern.test(parts[1]) ? parts[1] : null;
      }
    }
  } catch (_err) {
    return null;
  }

  return null;
}

// Student endpoint: list active videos filtered optionally by categoryId or search
exports.listVideos = asyncHandler(async (req, res) => {
  const { categoryId, search } = req.query;
  const filter = { isActive: true };

  if (categoryId) {
    filter.categoryId = categoryId;
  }
  if (search && String(search).trim()) {
    const regex = new RegExp(String(search).trim(), 'i');
    filter.$or = [{ title: regex }, { description: regex }];
  }

  const videos = await VideoLecture.find(filter)
    .populate('categoryId', 'name icon colorHex')
    .sort({ createdAt: -1 })
    .lean();

  return ApiResponse.success(res, { data: videos });
});

// Admin endpoint: list all videos
exports.adminListVideos = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.categoryId) {
    filter.categoryId = req.query.categoryId;
  }

  const videos = await VideoLecture.find(filter)
    .populate('categoryId', 'name icon colorHex')
    .sort({ createdAt: -1 })
    .lean();

  return ApiResponse.success(res, { data: videos });
});

// Admin endpoint: create video lecture
exports.adminCreateVideo = asyncHandler(async (req, res) => {
  const { title, description, categoryId, youtubeUrl, durationLabel, isActive } = req.body;

  const category = await Category.findById(categoryId);
  if (!category) {
    throw new ApiError(404, 'Selected category not found');
  }

  const youtubeId = extractYoutubeId(youtubeUrl);
  if (!youtubeId) {
    throw new ApiError(400, 'Please provide a valid YouTube video URL (watch, youtu.be, or shorts)');
  }

  const video = await VideoLecture.create({
    title: title.trim(),
    description: (description || '').trim(),
    categoryId: category._id,
    youtubeUrl: youtubeUrl.trim(),
    youtubeId,
    thumbnailUrl: `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`,
    durationLabel: (durationLabel || '').trim(),
    uploadedBy: req.user.id,
    isActive: isActive !== false,
  });

  await video.populate('categoryId', 'name icon colorHex');

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'YouTube video lecture added successfully',
    data: video,
  });
});

// Admin endpoint: update video lecture
exports.adminUpdateVideo = asyncHandler(async (req, res) => {
  const video = await VideoLecture.findById(req.params.id);
  if (!video) {
    throw new ApiError(404, 'Video lecture not found');
  }

  if (req.body.title !== undefined) {
    video.title = String(req.body.title).trim();
  }
  if (req.body.description !== undefined) {
    video.description = String(req.body.description).trim();
  }
  if (req.body.durationLabel !== undefined) {
    video.durationLabel = String(req.body.durationLabel).trim();
  }
  if (req.body.isActive !== undefined) {
    video.isActive = Boolean(req.body.isActive);
  }
  if (req.body.categoryId) {
    const category = await Category.findById(req.body.categoryId);
    if (!category) {
      throw new ApiError(404, 'Selected category not found');
    }
    video.categoryId = category._id;
  }
  if (req.body.youtubeUrl !== undefined) {
    const youtubeId = extractYoutubeId(req.body.youtubeUrl);
    if (!youtubeId) {
      throw new ApiError(400, 'Please provide a valid YouTube video URL');
    }
    video.youtubeUrl = String(req.body.youtubeUrl).trim();
    video.youtubeId = youtubeId;
    video.thumbnailUrl = `https://img.youtube.com/vi/${youtubeId}/hqdefault.jpg`;
  }

  await video.save();
  await video.populate('categoryId', 'name icon colorHex');

  return ApiResponse.success(res, {
    message: 'Video lecture updated successfully',
    data: video,
  });
});

// Admin endpoint: delete video lecture
exports.adminDeleteVideo = asyncHandler(async (req, res) => {
  const video = await VideoLecture.findByIdAndDelete(req.params.id);
  if (!video) {
    throw new ApiError(404, 'Video lecture not found');
  }

  return ApiResponse.success(res, {
    message: 'Video lecture deleted successfully',
  });
});
