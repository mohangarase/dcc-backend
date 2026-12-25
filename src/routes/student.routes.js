const express = require('express');
const { body } = require('express-validator');
const studentController = require('../controllers/student.controller');
const instituteController = require('../controllers/institute.controller');
const verifyJWT = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');
const { uploadAvatarImage } = require('../config/multer');

const router = express.Router();

router.use(verifyJWT);

router.get('/profile', studentController.getProfile);
router.get('/my-academics', instituteController.getMyAcademics);
router.put(
  '/profile',
  uploadAvatarImage.single('profilePhoto'),
  [
    body('fullName')
      .optional()
      .trim()
      .isLength({ min: 2, max: 80 })
      .withMessage('Full name must be between 2 and 80 characters'),
  ],
  validateRequest,
  studentController.updateProfile
);

router.put(
  '/change-password',
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword')
      .isLength({ min: 6, max: 64 })
      .withMessage('New password must be at least 6 characters'),
  ],
  validateRequest,
  studentController.changePassword
);

router.delete(
  '/account',
  [body('password').notEmpty().withMessage('Password confirmation is required')],
  validateRequest,
  studentController.deleteMyAccount
);

module.exports = router;
