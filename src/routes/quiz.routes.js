const express = require('express');
const quizController = require('../controllers/quiz.controller');
const verifyJWT = require('../middlewares/auth.middleware');

const router = express.Router();

router.use(verifyJWT);

router.get('/', quizController.listQuizzes);
router.get('/:id', quizController.getQuizById);
router.post('/:id/start', quizController.startQuiz);
router.post('/:id/submit', quizController.submitQuiz);
router.get('/:id/leaderboard', quizController.getQuizLeaderboard);

module.exports = router;
