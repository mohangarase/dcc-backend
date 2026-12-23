const Notification = require('../models/Notification');
const User = require('../models/User');

async function notifyAllActiveStudents({ title, body, type, referenceId = null }) {
  const students = await User.find({ role: 'student', isActive: true }).select('_id');
  if (!students.length) return 0;

  const docs = students.map((student) => ({
    userId: student._id,
    title,
    body,
    type,
    referenceId,
  }));

  await Notification.insertMany(docs);
  return docs.length;
}

async function notifyUser({ userId, title, body, type, referenceId = null }) {
  return Notification.create({
    userId,
    title,
    body,
    type,
    referenceId,
  });
}

module.exports = { notifyAllActiveStudents, notifyUser };
