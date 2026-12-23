const express = require('express');
const authController = require('../controllers/auth.controller');
const validateRequest = require('../middlewares/validate.middleware');
const { authRateLimiter, otpRateLimiter } = require('../middlewares/rateLimit.middleware');
const {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
} = require('../validators/auth.validator');

const router = express.Router();

router.post('/register', authRateLimiter, registerValidator, validateRequest, authController.register);
router.post('/login', authRateLimiter, loginValidator, validateRequest, authController.login);
router.post('/forgot-password', otpRateLimiter, forgotPasswordValidator, validateRequest, authController.forgotPassword);
router.post('/reset-password', otpRateLimiter, resetPasswordValidator, validateRequest, authController.resetPassword);

module.exports = router;
