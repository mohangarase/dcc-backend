const User = require('../models/User');
const Result = require('../models/Result');
const QuizAttempt = require('../models/QuizAttempt');
const TypingResult = require('../models/TypingResult');
const Notification = require('../models/Notification');
const Enrollment = require('../models/Enrollment');
const Admission = require('../models/Admission');
const Batch = require('../models/Batch');
const LiveSessionParticipant = require('../models/LiveSessionParticipant');
const LiveSignal = require('../models/LiveSignal');
const ApiError = require('../utils/ApiError');

async function deleteStudentCascade(studentId) {
  const student = await User.findOne({ _id: studentId, role: 'student' });
  if (!student) {
    throw new ApiError(404, 'Student account not found');
  }

  // Revert batch seat counts for active enrollments
  const activeEnrollments = await Enrollment.find({
    studentId: student._id,
    status: 'active',
  }).lean();

  for (const en of activeEnrollments) {
    const batch = await Batch.findById(en.batchId);
    if (batch) {
      batch.enrolledCount = Math.max(0, (batch.enrolledCount || 0) - 1);
      if (batch.status === 'full' && batch.enrolledCount < batch.maxCapacity) {
        batch.status = 'active';
      }
      await batch.save();
    }
  }

  await Promise.all([
    Enrollment.deleteMany({ studentId: student._id }),
    Admission.updateMany({ studentUserId: student._id }, { $set: { studentUserId: null } }),
    Result.deleteMany({ studentId: student._id }),
    QuizAttempt.deleteMany({ studentId: student._id }),
    TypingResult.deleteMany({ studentId: student._id }),
    Notification.deleteMany({ userId: student._id }),
    LiveSessionParticipant.deleteMany({ user: student._id }),
    LiveSignal.deleteMany({ fromUser: student._id }),
  ]);

  await User.findByIdAndDelete(student._id);
  return student;
}

module.exports = { deleteStudentCascade };
