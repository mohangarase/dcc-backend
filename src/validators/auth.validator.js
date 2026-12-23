const { body } = require('express-validator');

const mobileValidator = body('mobile')
  .trim()
  .matches(/^[6-9]\d{9}$/)
  .withMessage('Enter a valid 10-digit Indian mobile number');

const registerValidator = [
  body('fullName')
    .trim()
    .isLength({ min: 2, max: 80 })
    .withMessage('Full name must be between 2 and 80 characters'),
  mobileValidator,
  body('password')
    .isLength({ min: 6, max: 64 })
    .withMessage('Password must be at least 6 characters'),
  body('confirmPassword').custom((value, { req }) => {
    if (value !== req.body.password) {
      throw new Error('Password and Confirm Password do not match');
    }
    return true;
  }),
];

const loginValidator = [
  mobileValidator,
  body('password').notEmpty().withMessage('Password is required'),
];

const forgotPasswordValidator = [mobileValidator];

const resetPasswordValidator = [
  mobileValidator,
  body('otp')
    .trim()
    .isLength({ min: 6, max: 6 })
    .isNumeric()
    .withMessage('OTP must be a 6-digit number'),
  body('newPassword')
    .isLength({ min: 6, max: 64 })
    .withMessage('New password must be at least 6 characters'),
];

module.exports = {
  registerValidator,
  loginValidator,
  forgotPasswordValidator,
  resetPasswordValidator,
};
