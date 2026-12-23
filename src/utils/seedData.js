const bcrypt = require('bcrypt');
const env = require('../config/env');
const User = require('../models/User');
const Category = require('../models/Category');
const Quiz = require('../models/Quiz');
const Question = require('../models/Question');
const Announcement = require('../models/Announcement');

const DEFAULT_CATEGORIES = [
  { name: 'Computer Fundamentals', slug: 'computer-fundamentals', description: 'Basics of computers, memory, I/O devices & OS', icon: 'computer', colorHex: '#4F46E5', order: 1 },
  { name: 'MS Word', slug: 'ms-word', description: 'Word processing, formatting, mail merge & shortcuts', icon: 'description', colorHex: '#2563EB', order: 2 },
  { name: 'MS Excel', slug: 'ms-excel', description: 'Spreadsheets, formulas, functions & pivot tables', icon: 'table_chart', colorHex: '#059669', order: 3 },
  { name: 'MS PowerPoint', slug: 'ms-powerpoint', description: 'Presentations, slide master, animations & transitions', icon: 'slideshow', colorHex: '#EA580C', order: 4 },
  { name: 'Internet', slug: 'internet', description: 'Networking, browsers, email & cyber safety', icon: 'public', colorHex: '#0891B2', order: 5 },
  { name: 'Programming Basics', slug: 'programming-basics', description: 'Algorithms, flowcharts, C & Python fundamentals', icon: 'code', colorHex: '#7C3AED', order: 6 },
  { name: 'Computer Hardware', slug: 'computer-hardware', description: 'CPU, motherboard, storage & troubleshooting', icon: 'memory', colorHex: '#475569', order: 7 },
  { name: 'General Knowledge', slug: 'general-knowledge', description: 'IT awareness, abbreviations & competitive GK', icon: 'quiz', colorHex: '#D97706', order: 8 },
];

async function ensureSeedData() {
  // 1. Ensure default admin user
  let admin = await User.findOne({ role: 'admin' });
  if (!admin) {
    const passwordHash = await bcrypt.hash(env.adminPassword, 12);
    admin = await User.create({
      fullName: env.adminName,
      mobile: env.adminMobile,
      passwordHash,
      role: 'admin',
      isActive: true,
    });
    console.log(`[Seed] Admin created (mobile: ${env.adminMobile})`);
  }

  // 2. Ensure default 8 categories
  const existingCategories = await Category.countDocuments();
  if (existingCategories === 0) {
    await Category.insertMany(DEFAULT_CATEGORIES);
    console.log(`[Seed] Inserted ${DEFAULT_CATEGORIES.length} default quiz categories`);
  }

  // 3. Seed sample quiz & announcement if none exist (helpful for first-run testing)
  const existingQuizzes = await Quiz.countDocuments();
  if (existingQuizzes === 0) {
    const fundamentals = await Category.findOne({ slug: 'computer-fundamentals' });
    if (fundamentals) {
      const quiz = await Quiz.create({
        title: 'Computer Fundamentals – Mock Test 1',
        description: 'Essential computer basics covering CPU, memory, operating systems, and binary concepts.',
        categoryId: fundamentals._id,
        totalQuestions: 5,
        totalMarks: 5,
        passingMarks: 3,
        durationMinutes: 10,
        isPublished: true,
        createdBy: admin._id,
      });

      await Question.insertMany([
        {
          quizId: quiz._id,
          questionText: 'Which part of the computer is known as the brain of the computer?',
          options: ['RAM', 'CPU', 'Hard Disk', 'Monitor'],
          correctOptionIndex: 1,
          marks: 1,
          explanation: 'The Central Processing Unit (CPU) executes instructions and controls system operations.',
          order: 1,
        },
        {
          quizId: quiz._id,
          questionText: '1 Kilobyte (KB) is equal to how many bytes?',
          options: ['512 bytes', '1000 bytes', '1024 bytes', '2048 bytes'],
          correctOptionIndex: 2,
          marks: 1,
          explanation: 'In binary computing units, 1 KB = 2^10 = 1024 bytes.',
          order: 2,
        },
        {
          quizId: quiz._id,
          questionText: 'Which of the following is volatile memory?',
          options: ['ROM', 'Hard Drive', 'SSD', 'RAM'],
          correctOptionIndex: 3,
          marks: 1,
          explanation: 'RAM loses its stored contents when power is turned off.',
          order: 3,
        },
        {
          quizId: quiz._id,
          questionText: 'What does HTTP stand for?',
          options: [
            'HyperText Transfer Protocol',
            'High Transmission Text Program',
            'Hyperlink Terminal Transport Path',
            'Host Transfer Tracking Protocol',
          ],
          correctOptionIndex: 0,
          marks: 1,
          explanation: 'HTTP stands for HyperText Transfer Protocol.',
          order: 4,
        },
        {
          quizId: quiz._id,
          questionText: 'Which key combination is commonly used to copy selected text in Windows?',
          options: ['Ctrl + X', 'Ctrl + V', 'Ctrl + C', 'Ctrl + Z'],
          correctOptionIndex: 2,
          marks: 1,
          explanation: 'Ctrl + C copies the selected item to the clipboard.',
          order: 5,
        },
      ]);
      console.log('[Seed] Created sample published quiz with 5 questions');
    }
  }

  const existingAnnouncements = await Announcement.countDocuments();
  if (existingAnnouncements === 0) {
    await Announcement.create({
      title: 'Welcome to DCC Learning & Online Quiz Portal',
      message: 'Check the Quizzes section weekly for new practice tests and download subject-wise PDF notes from Study Materials.',
      type: 'general',
      isPinned: true,
      isActive: true,
      createdBy: admin._id,
    });
  }
}

if (require.main === module) {
  const { connectDB, disconnectDB } = require('../config/db');
  connectDB()
    .then(() => ensureSeedData())
    .then(() => {
      console.log('[Seed] Completed successfully');
      return disconnectDB();
    })
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}

module.exports = { ensureSeedData };
