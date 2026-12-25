const express = require('express');
const authController = require('../controllers/auth.controller');
const verifyJWT = require('../middlewares/auth.middleware');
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
router.get('/me', verifyJWT, authController.refreshSession);
router.post('/refresh', verifyJWT, authController.refreshSession);

module.exports = router;
