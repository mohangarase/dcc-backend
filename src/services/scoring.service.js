const Question = require('../models/Question');
const Quiz = require('../models/Quiz');
const Result = require('../models/Result');
const ApiError = require('../utils/ApiError');

/**
 * Recalculates and persists totalQuestions and totalMarks on a Quiz document.
 */
async function syncQuizTotals(quizId) {
  const questions = await Question.find({ quizId }).select('marks');
  const totalQuestions = questions.length;
  const totalMarks = questions.reduce((sum, q) => sum + (q.marks || 1), 0);

  const quiz = await Quiz.findById(quizId);
  if (!quiz) return null;

  quiz.totalQuestions = totalQuestions;
  quiz.totalMarks = totalMarks;
  if (quiz.passingMarks > totalMarks) {
    quiz.passingMarks = totalMarks;
  }
  await quiz.save();
  return quiz;
}

/**
 * Grades a student's quiz attempt strictly on the server, prevents duplicate
 * submissions, and persists the immutable Result document.
 */
async function gradeAndFinalizeAttempt({ attempt, quiz, submittedAnswers = [], autoSubmitted = false }) {
  if (attempt.status !== 'in_progress') {
    throw new ApiError(409, 'This quiz attempt has already been submitted');
  }

  const existingResult = await Result.findOne({ attemptId: attempt._id });
  if (existingResult) {
    throw new ApiError(409, 'Result has already been recorded for this quiz');
  }

  const questions = await Question.find({ quizId: quiz._id }).sort({ order: 1, createdAt: 1 });
  if (!questions.length) {
    throw new ApiError(400, 'Quiz has no questions to grade');
  }

  const answerMap = new Map();
  for (const ans of submittedAnswers) {
    if (ans && ans.questionId) {
      answerMap.set(String(ans.questionId), {
        selectedOptionIndex:
          typeof ans.selectedOptionIndex === 'number' &&
          ans.selectedOptionIndex >= 0 &&
          ans.selectedOptionIndex <= 3
            ? ans.selectedOptionIndex
            : null,
        markedForReview: Boolean(ans.markedForReview),
      });
    }
  }

  let correctCount = 0;
  let incorrectCount = 0;
  let unattemptedCount = 0;
  let totalMarks = 0;
  let obtainedMarks = 0;

  const normalizedAnswers = [];
  const questionReviews = [];

  for (const question of questions) {
    const qId = String(question._id);
    const ans = answerMap.get(qId) || { selectedOptionIndex: null, markedForReview: false };
    const marks = question.marks || 1;
    totalMarks += marks;

    const selected = ans.selectedOptionIndex;
    let isCorrect = false;
    let marksAwarded = 0;

    if (selected === null || selected === undefined) {
      unattemptedCount += 1;
    } else if (selected === question.correctOptionIndex) {
      isCorrect = true;
      correctCount += 1;
      marksAwarded = marks;
      obtainedMarks += marks;
    } else {
      incorrectCount += 1;
    }

    normalizedAnswers.push({
      questionId: question._id,
      selectedOptionIndex: selected,
      markedForReview: ans.markedForReview,
    });

    questionReviews.push({
      questionId: question._id,
      questionText: question.questionText,
      options: question.options,
      selectedOptionIndex: selected,
      correctOptionIndex: question.correctOptionIndex,
      isCorrect,
      marks,
      marksAwarded,
      explanation: question.explanation || '',
    });
  }

  const now = new Date();
  const maxSeconds = quiz.durationMinutes * 60;
  const elapsedSeconds = Math.floor((now.getTime() - attempt.startedAt.getTime()) / 1000);
  const timeTakenSeconds = Math.max(0, Math.min(elapsedSeconds, maxSeconds));
  const timedOut = now.getTime() > attempt.expiresAt.getTime();

  attempt.status = autoSubmitted || timedOut ? 'auto_submitted' : 'submitted';
  attempt.submittedAt = now;
  attempt.answers = normalizedAnswers;
  await attempt.save();

  const percentage = totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2)) : 0;
  const isPassed = obtainedMarks >= (quiz.passingMarks || 0);

  const result = await Result.create({
    attemptId: attempt._id,
    quizId: quiz._id,
    studentId: attempt.studentId,
    totalQuestions: questions.length,
    correctCount,
    incorrectCount,
    unattemptedCount,
    totalMarks,
    obtainedMarks,
    percentage,
    isPassed,
    timeTakenSeconds,
    questionReviews,
    submittedAt: now,
  });

  return result;
}

module.exports = { syncQuizTotals, gradeAndFinalizeAttempt };
