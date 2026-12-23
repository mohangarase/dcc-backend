const ExcelJS = require('exceljs');

function formatDuration(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}m ${secs}s`;
}

function escapeCsv(value) {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildResultsCsv(results) {
  const headers = [
    'Student Name',
    'Mobile',
    'Quiz Title',
    'Category',
    'Total Questions',
    'Correct',
    'Incorrect',
    'Unattempted',
    'Obtained Marks',
    'Total Marks',
    'Percentage (%)',
    'Status',
    'Time Taken',
    'Submitted At',
  ];

  const lines = [headers.map(escapeCsv).join(',')];

  for (const r of results) {
    const row = [
      r.studentId?.fullName || 'Unknown',
      r.studentId?.mobile || '',
      r.quizId?.title || 'Unknown Quiz',
      r.quizId?.categoryId?.name || '',
      r.totalQuestions,
      r.correctCount,
      r.incorrectCount,
      r.unattemptedCount,
      r.obtainedMarks,
      r.totalMarks,
      r.percentage,
      r.isPassed ? 'PASS' : 'FAIL',
      formatDuration(r.timeTakenSeconds || 0),
      r.submittedAt ? new Date(r.submittedAt).toISOString() : '',
    ];
    lines.push(row.map(escapeCsv).join(','));
  }

  return lines.join('\r\n');
}

async function buildResultsExcelBuffer(results) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Dakshita Computer Center (DCC)';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Student Results');
  sheet.columns = [
    { header: 'Student Name', key: 'studentName', width: 24 },
    { header: 'Mobile', key: 'mobile', width: 15 },
    { header: 'Quiz Title', key: 'quizTitle', width: 28 },
    { header: 'Category', key: 'category', width: 22 },
    { header: 'Questions', key: 'totalQuestions', width: 12 },
    { header: 'Correct', key: 'correctCount', width: 10 },
    { header: 'Incorrect', key: 'incorrectCount', width: 10 },
    { header: 'Unattempted', key: 'unattemptedCount', width: 13 },
    { header: 'Obtained Marks', key: 'obtainedMarks', width: 15 },
    { header: 'Total Marks', key: 'totalMarks', width: 12 },
    { header: 'Percentage (%)', key: 'percentage', width: 15 },
    { header: 'Status', key: 'status', width: 10 },
    { header: 'Time Taken', key: 'timeTaken', width: 13 },
    { header: 'Submitted At', key: 'submittedAt', width: 22 },
  ];

  sheet.getRow(1).font = { bold: true };

  for (const r of results) {
    sheet.addRow({
      studentName: r.studentId?.fullName || 'Unknown',
      mobile: r.studentId?.mobile || '',
      quizTitle: r.quizId?.title || 'Unknown Quiz',
      category: r.quizId?.categoryId?.name || '',
      totalQuestions: r.totalQuestions,
      correctCount: r.correctCount,
      incorrectCount: r.incorrectCount,
      unattemptedCount: r.unattemptedCount,
      obtainedMarks: r.obtainedMarks,
      totalMarks: r.totalMarks,
      percentage: r.percentage,
      status: r.isPassed ? 'PASS' : 'FAIL',
      timeTaken: formatDuration(r.timeTakenSeconds || 0),
      submittedAt: r.submittedAt ? new Date(r.submittedAt).toLocaleString('en-IN') : '',
    });
  }

  return workbook.xlsx.writeBuffer();
}

function buildTypingResultsCsv(results) {
  const headers = [
    'Student Name',
    'Mobile',
    'Paragraph Title',
    'Language',
    'Duration (Min)',
    'Time Taken',
    'Gross WPM',
    'Net WPM',
    'Accuracy (%)',
    'Total Typed',
    'Correct Chars',
    'Total Mistakes',
    'Backspaces',
    'Submitted At',
  ];

  const lines = [headers.map(escapeCsv).join(',')];

  for (const r of results) {
    const row = [
      r.studentId?.fullName || 'Unknown',
      r.studentId?.mobile || '',
      r.paragraphId?.title || 'Paragraph',
      (r.paragraphId?.language || 'english').toUpperCase(),
      r.durationMinutes,
      formatDuration(r.timeTakenSeconds || 0),
      r.grossWpm,
      r.netWpm,
      r.accuracy,
      r.totalTypedChars,
      r.correctChars,
      r.totalMistakes,
      r.backspaceCount,
      r.submittedAt ? new Date(r.submittedAt).toISOString() : '',
    ];
    lines.push(row.map(escapeCsv).join(','));
  }

  return lines.join('\r\n');
}

async function buildTypingResultsExcelBuffer(results) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Dakshita Computer Center (DCC)';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Typing Reports');
  sheet.columns = [
    { header: 'Student Name', key: 'studentName', width: 22 },
    { header: 'Mobile', key: 'mobile', width: 14 },
    { header: 'Paragraph', key: 'paragraphTitle', width: 30 },
    { header: 'Language', key: 'language', width: 12 },
    { header: 'Duration (Min)', key: 'durationMinutes', width: 14 },
    { header: 'Time Taken', key: 'timeTaken', width: 13 },
    { header: 'Gross WPM', key: 'grossWpm', width: 12 },
    { header: 'Net WPM', key: 'netWpm', width: 12 },
    { header: 'Accuracy (%)', key: 'accuracy', width: 14 },
    { header: 'Typed Chars', key: 'totalTypedChars', width: 13 },
    { header: 'Correct Chars', key: 'correctChars', width: 14 },
    { header: 'Mistakes', key: 'totalMistakes', width: 11 },
    { header: 'Backspaces', key: 'backspaceCount', width: 12 },
    { header: 'Submitted At', key: 'submittedAt', width: 22 },
  ];
  sheet.getRow(1).font = { bold: true };

  for (const r of results) {
    sheet.addRow({
      studentName: r.studentId?.fullName || 'Unknown',
      mobile: r.studentId?.mobile || '',
      paragraphTitle: r.paragraphId?.title || 'Paragraph',
      language: (r.paragraphId?.language || 'english').toUpperCase(),
      durationMinutes: r.durationMinutes,
      timeTaken: formatDuration(r.timeTakenSeconds || 0),
      grossWpm: r.grossWpm,
      netWpm: r.netWpm,
      accuracy: r.accuracy,
      totalTypedChars: r.totalTypedChars,
      correctChars: r.correctChars,
      totalMistakes: r.totalMistakes,
      backspaceCount: r.backspaceCount,
      submittedAt: r.submittedAt ? new Date(r.submittedAt).toLocaleString('en-IN') : '',
    });
  }

  return workbook.xlsx.writeBuffer();
}

module.exports = {
  buildResultsCsv,
  buildResultsExcelBuffer,
  buildTypingResultsCsv,
  buildTypingResultsExcelBuffer,
};
