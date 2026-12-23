const express = require('express');
const { body } = require('express-validator');
const typingController = require('../controllers/typing.controller');
const verifyJWT = require('../middlewares/auth.middleware');
const validateRequest = require('../middlewares/validate.middleware');

const router = express.Router();

router.use(verifyJWT);

router.get('/paragraphs', typingController.listActiveParagraphs);
router.get('/results', typingController.listMyTypingResults);
router.post(
  '/submit',
  [
    body('paragraphId').notEmpty().withMessage('paragraphId is required'),
    body('durationMinutes').isIn([5, 10, 15]).withMessage('durationMinutes must be 5, 10, or 15'),
    body('timeTakenSeconds').isInt({ min: 1 }).withMessage('timeTakenSeconds must be >= 1'),
    body('totalTypedChars').isInt({ min: 0 }),
    body('correctChars').isInt({ min: 0 }),
    body('totalMistakes').isInt({ min: 0 }),
  ],
  validateRequest,
  typingController.submitTypingTest
);

module.exports = router;
