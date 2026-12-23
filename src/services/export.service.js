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

module.exports = { buildResultsCsv, buildResultsExcelBuffer };
