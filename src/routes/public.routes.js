const express = require('express');
const { body } = require('express-validator');
const instituteController = require('../controllers/institute.controller');
const validateRequest = require('../middlewares/validate.middleware');
const { uploadAdmissionFiles } = require('../config/multer');

const router = express.Router();

router.get('/home', instituteController.getPublicHome);
router.get('/courses', instituteController.listPublicCourses);
router.get('/courses/:slugOrId', instituteController.getPublicCourseDetail);
router.get('/batches', instituteController.listPublicBatches);

router.post(
  '/admissions',
  uploadAdmissionFiles.fields([
    { name: 'photo', maxCount: 1 },
    { name: 'documents', maxCount: 5 },
  ]),
  [
    body('courseId').trim().notEmpty().withMessage('Course selection is required'),
    body('batchId').trim().notEmpty().withMessage('Batch selection is required'),
    body('fullName').trim().isLength({ min: 2, max: 100 }).withMessage('Full name is required'),
    body('fatherName').trim().isLength({ min: 2, max: 100 }).withMessage('Father name is required'),
    body('dob').trim().notEmpty().withMessage('Date of birth is required'),
    body('gender').isIn(['Male', 'Female', 'Other']).withMessage('Valid gender is required'),
    body('mobile').trim().matches(/^\d{10}$/).withMessage('Valid 10-digit mobile number is required'),
    body('address').trim().notEmpty().withMessage('Address is required'),
    body('state').trim().notEmpty().withMessage('State is required'),
    body('district').trim().notEmpty().withMessage('District is required'),
    body('qualification').trim().notEmpty().withMessage('Qualification is required'),
  ],
  validateRequest,
  instituteController.submitOnlineAdmission
);

router.get('/admissions/track', instituteController.trackAdmissionStatus);

module.exports = router;
