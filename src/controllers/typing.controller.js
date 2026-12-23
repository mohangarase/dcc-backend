const TypingParagraph = require('../models/TypingParagraph');
const TypingResult = require('../models/TypingResult');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const listActiveParagraphs = asyncHandler(async (req, res) => {
  const { difficulty, language } = req.query;
  const filter = { isActive: true };
  if (difficulty) filter.difficulty = difficulty;
  if (language) filter.language = language;

  const paragraphs = await TypingParagraph.find(filter).sort({ createdAt: -1 }).lean();
  return ApiResponse.success(res, { data: paragraphs });
});

const submitTypingTest = asyncHandler(async (req, res) => {
  const {
    paragraphId,
    paragraphTitle,
    durationMinutes,
    timeTakenSeconds,
    totalTypedChars,
    correctChars,
    totalMistakes,
    uncorrectedErrors = 0,
    backspaceCount = 0,
    completedParagraph = false,
  } = req.body;

  let paragraph = await TypingParagraph.findById(paragraphId).catch(() => null);
  if (!paragraph && paragraphTitle) {
    paragraph = await TypingParagraph.findOne({ title: paragraphTitle });
  }
  if (!paragraph) {
    throw new ApiError(404, 'Typing paragraph not found. Please refresh the page.');
  }

  const allowedDurations = [5, 10, 15];
  const parsedDuration = Number(durationMinutes);
  if (!allowedDurations.includes(parsedDuration)) {
    throw new ApiError(400, 'Duration must be 5, 10, or 15 minutes');
  }

  const safeSeconds = Math.max(1, Math.min(Number(timeTakenSeconds) || 1, parsedDuration * 60));
  const minutes = safeSeconds / 60;

  const safeTyped = Math.max(0, Number(totalTypedChars) || 0);
  const safeCorrect = Math.max(0, Math.min(Number(correctChars) || 0, safeTyped));
  const safeMistakes = Math.max(0, Number(totalMistakes) || 0);
  const safeUncorrected = Math.max(0, Number(uncorrectedErrors) || 0);
  const safeBackspaces = Math.max(0, Number(backspaceCount) || 0);

  // Real typing engine formulas:
  // Gross Speed = (Total typed characters / 5) / minutes
  // Net Speed = Gross Speed - (mistakes / minutes), floored at 0
  // Accuracy = (Correct characters / total typed attempts) * 100
  const grossWpm = Number(((safeTyped / 5) / minutes).toFixed(1));
  const netWpm = Number(Math.max(0, grossWpm - safeMistakes / minutes).toFixed(1));
  const totalAttempts = safeCorrect + safeMistakes;
  const accuracy =
    totalAttempts > 0
      ? Number(Math.min(100, Math.max(0, (safeCorrect / totalAttempts) * 100)).toFixed(2))
      : 0;

  const result = await TypingResult.create({
    studentId: req.user.id,
    paragraphId: paragraph._id,
    durationMinutes: parsedDuration,
    timeTakenSeconds: safeSeconds,
    totalTypedChars: safeTyped,
    correctChars: safeCorrect,
    totalMistakes: safeMistakes,
    uncorrectedErrors: safeUncorrected,
    backspaceCount: safeBackspaces,
    grossWpm,
    netWpm,
    accuracy,
    completedParagraph: Boolean(completedParagraph),
    submittedAt: new Date(),
  });

  const populated = await TypingResult.findById(result._id)
    .populate('paragraphId', 'title language difficulty category wordCount charCount')
    .lean();

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Typing test result saved',
    data: populated,
  });
});

const listMyTypingResults = asyncHandler(async (req, res) => {
  const results = await TypingResult.find({ studentId: req.user.id })
    .populate('paragraphId', 'title language difficulty category')
    .sort({ submittedAt: -1 })
    .limit(50)
    .lean();

  return ApiResponse.success(res, { data: results });
});

module.exports = {
  listActiveParagraphs,
  submitTypingTest,
  listMyTypingResults,
};
