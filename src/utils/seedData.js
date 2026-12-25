const bcrypt = require('bcrypt');
const env = require('../config/env');
const User = require('../models/User');
const Category = require('../models/Category');
const Quiz = require('../models/Quiz');
const Question = require('../models/Question');
const Announcement = require('../models/Announcement');
const TypingParagraph = require('../models/TypingParagraph');
const Center = require('../models/Center');
const Course = require('../models/Course');
const Batch = require('../models/Batch');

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
  let admin = await User.findOne({ mobile: env.adminMobile });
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

  const existingEnglish = await TypingParagraph.countDocuments({ language: 'english' });
  if (existingEnglish === 0) {
    await TypingParagraph.create([
      {
        title: 'Computer Fundamentals & Digital Skills',
        language: 'english',
        difficulty: 'easy',
        category: 'Computer Basics',
        content:
          'Computers have become an essential part of modern education and office administration. Learning accurate touch typing improves both speed and confidence when preparing documents, spreadsheets, and emails. Regular practice helps reduce mistakes and builds strong muscle memory for every key on the keyboard.',
        createdBy: admin._id,
      },
      {
        title: 'Microsoft Office Productivity Suite',
        language: 'english',
        difficulty: 'medium',
        category: 'MS Office',
        content:
          'Office productivity tools such as Word, Excel, and PowerPoint empower students and professionals to organize information clearly. In Word, clean formatting and keyboard shortcuts save valuable time. In Excel, formulas and pivot tables turn raw numbers into actionable insights for business decisions.',
        createdBy: admin._id,
      },
      {
        title: 'Internet Safety and Cloud Collaboration',
        language: 'english',
        difficulty: 'hard',
        category: 'Networking & Security',
        content:
          'Cloud computing enables teams to collaborate on shared files from anywhere across the globe while maintaining version history and access controls. However, strong cyber hygiene remains critical: always verify HTTPS certificates, enable two-factor authentication, avoid suspicious links, and update passwords regularly.',
        createdBy: admin._id,
      },
    ]);
    console.log('[Seed] Created 3 default English typing practice paragraphs');
  }

  const existingHindi = await TypingParagraph.countDocuments({ language: 'hindi' });
  if (existingHindi === 0) {
    await TypingParagraph.create([
      {
        title: 'कंप्यूटर शिक्षा और टाइपिंग का महत्व',
        language: 'hindi',
        difficulty: 'easy',
        category: 'Computer Basics',
        content:
          'आज के आधुनिक युग में कंप्यूटर शिक्षा हर छात्र के लिए अत्यंत आवश्यक हो गई है। नियमित हिंदी टाइपिंग अभ्यास से आपकी गति और सटीकता दोनों में तेजी से सुधार होता है। सरकारी और निजी कार्यालयों में कुशल टाइपिंग जानने वाले छात्रों को हमेशा प्राथमिकता दी जाती है।',
        createdBy: admin._id,
      },
      {
        title: 'डिजिटल इंडिया और इंटरनेट सुरक्षा',
        language: 'hindi',
        difficulty: 'medium',
        category: 'Internet & Safety',
        content:
          'डिजिटल तकनीक ने शिक्षा, बैंकिंग और व्यापार के तरीकों को पूरी तरह बदल दिया है। ऑनलाइन सेवाओं का उपयोग करते समय हमें हमेशा मजबूत पासवर्ड रखना चाहिए और किसी भी अनजान लिंक पर क्लिक करने से बचना चाहिए। सुरक्षित इंटरनेट उपयोग हर जागरूक नागरिक की जिम्मेदारी है।',
        createdBy: admin._id,
      },
      {
        title: 'एमएस ऑफिस और डेटा प्रबंधन',
        language: 'hindi',
        difficulty: 'hard',
        category: 'MS Office',
        content:
          'कार्यालय प्रबंधन में माइक्रोसॉफ्ट वर्ड, एक्सेल और पावरपॉइंट सबसे अधिक उपयोग किए जाने वाले सॉफ्टवेयर हैं। वर्ड में पत्र और रिपोर्ट तैयार किए जाते हैं, जबकि एक्सेल में फॉर्मूला और चार्ट की सहायता से बड़े डेटा का सटीक विश्लेषण आसानी से किया जा सकता है।',
        createdBy: admin._id,
      },
    ]);
    console.log('[Seed] Created 3 default Hindi typing practice paragraphs');
  }

  // 5. Ensure default Center, 3 Flagship Courses (MP CPCT, DCA, PGDCA), and Batches
  let center = await Center.findOne({ code: 'DCC-MAIN' });
  if (!center) {
    center = await Center.create({
      name: 'Dhakshita Computer Center',
      code: 'DCC-MAIN',
      tagline: 'Career-Focused MP CPCT, DCA & PGDCA Computer Training',
      address: 'Main Education Campus, Computer Training Wing',
      phone: '+919999999999',
      whatsapp: '919999999999',
    });
    console.log('[Seed] Default Center created (DCC-MAIN)');
  }

  const existingCourses = await Course.countDocuments({ centerId: center._id });
  if (existingCourses === 0) {
    const courses = await Course.insertMany([
      {
        centerId: center._id,
        code: 'MP_CPCT',
        slug: 'mp-cpct-preparation',
        title: 'MP CPCT Preparation',
        shortName: 'MP CPCT',
        programType: 'cpct',
        durationLabel: '3–6 Months',
        totalFee: 4500,
        registrationFee: 500,
        eligibility: '12th Pass (or equivalent)',
        description:
          'Complete preparation for Madhya Pradesh Computer Proficiency Certification Test (CPCT) covering MCQ sections plus Hindi (Remington Gail & Inscript) and English typing speed mastery.',
        highlights: [
          'Hindi Typing: Remington Gail & Inscript Layouts',
          'English Typing Speed & Accuracy Labs',
          'Computer Knowledge, Reasoning, Maths & GK MCQs',
          'Timed CPCT Mock Tests & Performance Analytics',
        ],
        semesters: [
          {
            semesterNumber: 1,
            title: 'CPCT Complete Syllabus Module',
            subjects: [
              { code: 'CPCT-101', name: 'Computer Proficiency & IT Fundamentals', hasPractical: true, credits: 4, topics: ['Hardware & Software', 'Operating Systems', 'MS Office', 'Networking & Internet'] },
              { code: 'CPCT-102', name: 'Reading Comprehension, Reasoning & Quantitative Aptitude', hasPractical: false, credits: 3, topics: ['Logical Reasoning', 'Mathematics', 'General Awareness'] },
              { code: 'CPCT-103', name: 'English Typing Practice (30+ WPM Target)', hasPractical: true, credits: 3, topics: ['Touch Typing', 'Accuracy & Error Control', 'Timed Paragraphs'] },
              { code: 'CPCT-104', name: 'Hindi Typing Practice (Remington Gail & Inscript)', hasPractical: true, credits: 3, topics: ['Remington Gail Layout', 'Inscript Keyboard Layout', 'Speed Drills'] },
            ],
          },
        ],
        cpctConfig: {
          hindiLayouts: ['Remington Gail', 'Inscript'],
          examSections: ['Computer Proficiency', 'Reasoning', 'Quantitative Aptitude', 'General Awareness', 'English Typing', 'Hindi Typing'],
          englishTargetWpm: 30,
          hindiTargetWpm: 20,
          examRuleNotes: 'Configurable according to latest MP CPCT guidelines.',
        },
        academicRuleNotes: 'CPCT scoring and typing benchmarks are configurable from the Admin Course panel.',
        isFeatured: true,
        isPublished: true,
        displayOrder: 1,
      },
      {
        centerId: center._id,
        code: 'DCA',
        slug: 'dca-diploma-in-computer-applications',
        title: 'DCA – Diploma in Computer Applications',
        shortName: 'DCA',
        programType: 'dca',
        durationLabel: '1 Year (2 Semesters)',
        totalFee: 9500,
        registrationFee: 1000,
        eligibility: '12th Pass in Any Stream',
        description:
          'Foundational one-year diploma covering Computer Fundamentals, Operating Systems, MS Office suite, Internet & Networking, Database Basics, and Web Designing.',
        highlights: [
          'Hands-on MS Word, Excel & PowerPoint Training',
          'Database Fundamentals & Internet Applications',
          'HTML & CSS Web Page Basics',
          'Configurable University / Institute Syllabus',
        ],
        semesters: [
          {
            semesterNumber: 1,
            title: 'Semester 1 – Office & Computing Foundations',
            subjects: [
              { code: 'DCA-101', name: 'Computer Fundamentals', hasPractical: true, credits: 4, topics: ['Computer Architecture', 'Memory & Storage', 'Number Systems'] },
              { code: 'DCA-102', name: 'Operating Systems', hasPractical: true, credits: 4, topics: ['Windows OS', 'File Management', 'System Utilities'] },
              { code: 'DCA-103', name: 'MS Word & Documentation', hasPractical: true, credits: 4, topics: ['Formatting', 'Mail Merge', 'Tables & Templates'] },
              { code: 'DCA-104', name: 'MS Excel & Spreadsheets', hasPractical: true, credits: 4, topics: ['Formulas', 'Functions', 'Charts & Data Analysis'] },
              { code: 'DCA-105', name: 'MS PowerPoint Presentations', hasPractical: true, credits: 3, topics: ['Slide Design', 'Transitions', 'Multimedia Decks'] },
            ],
          },
          {
            semesterNumber: 2,
            title: 'Semester 2 – Internet, Database & Web Basics',
            subjects: [
              { code: 'DCA-201', name: 'Internet and Email', hasPractical: true, credits: 3, topics: ['Browsers', 'Email Etiquette', 'Cyber Safety'] },
              { code: 'DCA-202', name: 'Computer Networking Basics', hasPractical: false, credits: 3, topics: ['LAN/WAN', 'Protocols', 'Network Devices'] },
              { code: 'DCA-203', name: 'Database Fundamentals', hasPractical: true, credits: 4, topics: ['Tables & Keys', 'Queries', 'Forms & Reports'] },
              { code: 'DCA-204', name: 'HTML & CSS Web Basics', hasPractical: true, credits: 4, topics: ['HTML Tags', 'Forms & Tables', 'CSS Styling'] },
              { code: 'DCA-205', name: 'Practical Assignments & Lab', hasPractical: true, credits: 4, topics: ['Guided Office & Web Assignments'] },
            ],
          },
        ],
        academicRuleNotes: 'DCA semester structure and exam pattern are configurable per affiliated university guidelines.',
        isFeatured: true,
        isPublished: true,
        displayOrder: 2,
      },
      {
        centerId: center._id,
        code: 'PGDCA',
        slug: 'pgdca-post-graduate-diploma-in-computer-applications',
        title: 'PGDCA – Post Graduate Diploma in Computer Applications',
        shortName: 'PGDCA',
        programType: 'pgdca',
        durationLabel: '1 Year (2 Semesters)',
        totalFee: 14500,
        registrationFee: 1500,
        eligibility: 'Graduation in Any Discipline',
        description:
          'Career-ready postgraduate diploma covering Programming in C/C++, Data Structures, DBMS & SQL, Software Engineering, Web Development, Python, and Practical Projects.',
        highlights: [
          'C / C++ & Python Programming Labs',
          'DBMS, SQL & Data Structures',
          'Full-Stack Web Development & Software Engineering',
          'Practical Project & Internal Assessment Support',
        ],
        semesters: [
          {
            semesterNumber: 1,
            title: 'Semester 1 – Programming & Core Systems',
            subjects: [
              { code: 'PGDCA-101', name: 'Advanced Computer Fundamentals', hasPractical: true, credits: 4, topics: ['System Architecture', 'Digital Logic'] },
              { code: 'PGDCA-102', name: 'Programming in C / C++', hasPractical: true, credits: 4, topics: ['Control Flow', 'Functions & Pointers', 'OOP Concepts'] },
              { code: 'PGDCA-103', name: 'Data Structures', hasPractical: true, credits: 4, topics: ['Arrays & Linked Lists', 'Stacks, Queues & Trees'] },
              { code: 'PGDCA-104', name: 'DBMS & SQL', hasPractical: true, credits: 4, topics: ['Normalization', 'ER Modeling', 'SQL Queries & Joins'] },
              { code: 'PGDCA-105', name: 'Operating Systems', hasPractical: true, credits: 4, topics: ['Process Scheduling', 'Memory & File Systems'] },
            ],
          },
          {
            semesterNumber: 2,
            title: 'Semester 2 – Modern Development & Project',
            subjects: [
              { code: 'PGDCA-201', name: 'Software Engineering', hasPractical: false, credits: 4, topics: ['SDLC', 'Agile', 'Testing & QA'] },
              { code: 'PGDCA-202', name: 'Web Development', hasPractical: true, credits: 4, topics: ['HTML5, CSS3 & JavaScript', 'Dynamic Web Apps'] },
              { code: 'PGDCA-203', name: 'Computer Networks', hasPractical: false, credits: 4, topics: ['TCP/IP', 'OSI Model', 'Routing & Security'] },
              { code: 'PGDCA-204', name: 'Python Programming', hasPractical: true, credits: 4, topics: ['Data Types', 'Modules', 'File & Automation Scripts'] },
              { code: 'PGDCA-205', name: 'Practical Major Project', hasPractical: true, credits: 6, topics: ['Synopsis', 'Implementation', 'Viva & Documentation'] },
            ],
          },
        ],
        academicRuleNotes: 'PGDCA semester structure, internal assessment, and project rules are configurable per affiliated university.',
        isFeatured: true,
        isPublished: true,
        displayOrder: 3,
      },
    ]);

    const [cpctCourse, dcaCourse, pgdcaCourse] = courses;
    const nextMonday = new Date();
    nextMonday.setDate(nextMonday.getDate() + 7);
    const endSixMonths = new Date(nextMonday);
    endSixMonths.setMonth(endSixMonths.getMonth() + 6);
    const endOneYear = new Date(nextMonday);
    endOneYear.setFullYear(endOneYear.getFullYear() + 1);

    await Batch.insertMany([
      {
        centerId: center._id,
        courseId: cpctCourse._id,
        name: 'CPCT Morning Batch',
        code: 'CPCT-M1',
        startDate: new Date(),
        endDate: endSixMonths,
        timing: '08:00 AM – 09:30 AM',
        daysOfWeek: 'Mon - Sat',
        maxCapacity: 30,
        enrolledCount: 0,
        roomName: 'Typing Lab 1',
        status: 'active',
      },
      {
        centerId: center._id,
        courseId: cpctCourse._id,
        name: 'CPCT Evening Batch',
        code: 'CPCT-E1',
        startDate: nextMonday,
        endDate: endSixMonths,
        timing: '04:30 PM – 06:00 PM',
        daysOfWeek: 'Mon - Sat',
        maxCapacity: 30,
        enrolledCount: 0,
        roomName: 'Typing Lab 2',
        status: 'upcoming',
      },
      {
        centerId: center._id,
        courseId: dcaCourse._id,
        name: 'DCA Batch A',
        code: 'DCA-A1',
        startDate: new Date(),
        endDate: endOneYear,
        timing: '10:00 AM – 12:00 PM',
        daysOfWeek: 'Mon - Sat',
        maxCapacity: 40,
        enrolledCount: 0,
        roomName: 'Computer Lab A',
        status: 'active',
      },
      {
        centerId: center._id,
        courseId: dcaCourse._id,
        name: 'DCA Batch B',
        code: 'DCA-B1',
        startDate: nextMonday,
        endDate: endOneYear,
        timing: '02:00 PM – 04:00 PM',
        daysOfWeek: 'Mon - Sat',
        maxCapacity: 40,
        enrolledCount: 0,
        roomName: 'Computer Lab B',
        status: 'upcoming',
      },
      {
        centerId: center._id,
        courseId: pgdcaCourse._id,
        name: 'PGDCA Batch A',
        code: 'PGDCA-A1',
        startDate: new Date(),
        endDate: endOneYear,
        timing: '11:30 AM – 01:30 PM',
        daysOfWeek: 'Mon - Sat',
        maxCapacity: 35,
        enrolledCount: 0,
        roomName: 'Advanced Lab 1',
        status: 'active',
      },
    ]);
    console.log('[Seed] Seeded MP CPCT, DCA, PGDCA courses and 5 batches');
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
