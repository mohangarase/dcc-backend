const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');
const { generateOtpForUser, verifyUserOtp, OTP_TTL_MINUTES } = require('../services/otp.service');

function signAuthToken(user) {
  const payload = {
    sub: user._id.toString(),
    role: user.role,
  };
  if (env.jwtExpiresIn === 'never' || env.jwtExpiresIn === 'none') {
    return jwt.sign(payload, env.jwtSecret);
  }
  return jwt.sign(payload, env.jwtSecret, { expiresIn: env.jwtExpiresIn });
}

function sanitizeUser(user) {
  return {
    id: user._id,
    fullName: user.fullName,
    mobile: user.mobile,
    role: user.role,
    profilePhoto: user.profilePhoto || '',
    isActive: user.isActive,
    createdAt: user.createdAt,
  };
}

const register = asyncHandler(async (req, res) => {
  const { fullName, mobile, password } = req.body;

  const existingUser = await User.findOne({ mobile });
  if (existingUser) {
    throw new ApiError(409, 'An account with this mobile number already exists');
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await User.create({
    fullName: fullName.trim(),
    mobile: mobile.trim(),
    passwordHash,
    role: 'student',
  });

  const token = signAuthToken(user);

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Student registered successfully',
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
});

const login = asyncHandler(async (req, res) => {
  const { mobile, password } = req.body;

  const user = await User.findOne({ mobile }).select('+passwordHash');
  if (!user) {
    throw new ApiError(401, 'Invalid mobile number or password');
  }

  if (!user.isActive) {
    throw new ApiError(403, 'Your account is deactivated. Please contact Dakshita Computer Center.');
  }

  const isPasswordValid = await bcrypt.compare(password, user.passwordHash);
  if (!isPasswordValid) {
    throw new ApiError(401, 'Invalid mobile number or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAuthToken(user);

  return ApiResponse.success(res, {
    message: 'Login successful',
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
});

const forgotPassword = asyncHandler(async (req, res) => {
  const { mobile } = req.body;
  const user = await User.findOne({ mobile });

  if (!user) {
    throw new ApiError(404, 'No account found with this mobile number');
  }

  const otp = await generateOtpForUser(user);

  // In production, integrate an SMS gateway here (e.g. MSG91/Twilio).
  // Returning devOtp only when NODE_ENV !== 'production' enables full end-to-end testing.
  const responseData = {
    expiresInMinutes: OTP_TTL_MINUTES,
  };
  if (env.nodeEnv !== 'production') {
    responseData.devOtp = otp;
  }

  return ApiResponse.success(res, {
    message: 'OTP generated and sent to your registered mobile number',
    data: responseData,
  });
});

const resetPassword = asyncHandler(async (req, res) => {
  const { mobile, otp, newPassword } = req.body;

  const user = await User.findOne({ mobile }).select('+resetOtpHash +resetOtpExpiresAt +passwordHash');
  if (!user) {
    throw new ApiError(404, 'No account found with this mobile number');
  }

  const isValidOtp = await verifyUserOtp(user, otp);
  if (!isValidOtp) {
    throw new ApiError(400, 'Invalid or expired OTP');
  }

  user.passwordHash = await bcrypt.hash(newPassword, 12);
  user.resetOtpHash = undefined;
  user.resetOtpExpiresAt = undefined;
  await user.save();

  return ApiResponse.success(res, {
    message: 'Password has been reset successfully. You can now log in.',
  });
});

const refreshSession = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id);
  if (!user) {
    throw new ApiError(401, 'User account not found');
  }
  if (!user.isActive) {
    throw new ApiError(403, 'Your account has been deactivated. Contact DCC administration.');
  }

  const token = signAuthToken(user);

  return ApiResponse.success(res, {
    message: 'Session active',
    data: {
      token,
      user: sanitizeUser(user),
    },
  });
});

module.exports = {
  register,
  login,
  forgotPassword,
  resetPassword,
  refreshSession,
};
