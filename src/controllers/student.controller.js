const bcrypt = require('bcrypt');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { deleteStudentCascade } = require('../services/cleanup.service');

const getProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new ApiError(404, 'Student profile not found');
  }

  return ApiResponse.success(res, {
    data: {
      id: user._id,
      fullName: user.fullName,
      mobile: user.mobile,
      role: user.role,
      profilePhoto: user.profilePhoto || '',
      isActive: user.isActive,
      createdAt: user.createdAt,
    },
  });
});

const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new ApiError(404, 'Student profile not found');
  }

  if (req.body.fullName && req.body.fullName.trim()) {
    user.fullName = req.body.fullName.trim();
  }

  if (req.file) {
    user.profilePhoto = `/uploads/avatars/${req.file.filename}`;
  }

  await user.save();

  return ApiResponse.success(res, {
    message: 'Profile updated successfully',
    data: {
      id: user._id,
      fullName: user.fullName,
      mobile: user.mobile,
      role: user.role,
      profilePhoto: user.profilePhoto || '',
      isActive: user.isActive,
      createdAt: user.createdAt,
    },
  });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const user = await User.findById(req.user.id).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'User not found');
  }

  const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(400, 'Current password is incorrect');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();

  return ApiResponse.success(res, {
    message: 'Password changed successfully',
  });
});

const deleteMyAccount = asyncHandler(async (req, res) => {
  if (req.user.role !== 'student') {
    throw new ApiError(403, 'Only student accounts can self-delete via this endpoint');
  }

  const { password } = req.body;
  const user = await User.findById(req.user.id).select('+passwordHash');
  if (!user) {
    throw new ApiError(404, 'Account not found');
  }

  const isMatch = await bcrypt.compare(password, user.passwordHash);
  if (!isMatch) {
    throw new ApiError(400, 'Incorrect password. Account deletion cancelled.');
  }

  await deleteStudentCascade(user._id);

  return ApiResponse.success(res, {
    message: 'Your account and associated records have been permanently deleted',
  });
});

module.exports = {
  getProfile,
  updateProfile,
  changePassword,
  deleteMyAccount,
};
