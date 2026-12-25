const bcrypt = require('bcrypt');
const Center = require('../models/Center');
const CenterSettings = require('../models/CenterSettings');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const Admission = require('../models/Admission');
const Enrollment = require('../models/Enrollment');
const User = require('../models/User');
const VideoLecture = require('../models/VideoLecture');
const StudyMaterial = require('../models/StudyMaterial');
const { notifyUser } = require('../services/notification.service');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

async function getPrimaryCenter() {
  let center = await Center.findOne({ isActive: true }).sort({ createdAt: 1 });
  if (!center) {
    center = await Center.create({
      name: 'Dhakshita Computer Center',
      code: 'DCC-MAIN',
    });
  }
  return center;
}

function serializeBatch(batchDoc) {
  const b = batchDoc.toObject ? batchDoc.toObject() : batchDoc;
  const maxCap = Number(b.maxCapacity || 0);
  const enrolled = Number(b.enrolledCount || 0);
  return {
    ...b,
    availableSeats: Math.max(0, maxCap - enrolled),
  };
}

function slugifyCourse(text) {
  return String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// ---------------- PUBLIC WEBSITE ENDPOINTS ----------------

exports.getPublicHome = asyncHandler(async (_req, res) => {
  const center = await getPrimaryCenter();
  const [settings, courses, batches] = await Promise.all([
    CenterSettings.findOne({ key: 'default' }).lean(),
    Course.find({ centerId: center._id, isPublished: true })
      .sort({ displayOrder: 1, createdAt: 1 })
      .lean(),
    Batch.find({
      centerId: center._id,
      status: { $in: ['upcoming', 'active'] },
    })
      .populate('courseId', 'title shortName code slug programType durationLabel totalFee')
      .populate('teacherIds', 'fullName')
      .sort({ startDate: 1 })
      .lean(),
  ]);

  const formattedBatches = batches.map(serializeBatch);
  const totalOpenSeats = formattedBatches.reduce((sum, b) => sum + b.availableSeats, 0);

  return ApiResponse.success(res, {
    data: {
      center,
      settings: settings || {},
      courses,
      batches: formattedBatches,
      stats: {
        totalCourses: courses.length,
        activeBatches: formattedBatches.length,
        availableSeats: totalOpenSeats,
      },
    },
  });
});

exports.listPublicCourses = asyncHandler(async (_req, res) => {
  const center = await getPrimaryCenter();
  const courses = await Course.find({ centerId: center._id, isPublished: true })
    .sort({ displayOrder: 1, createdAt: 1 })
    .lean();

  const batches = await Batch.find({
    centerId: center._id,
    status: { $in: ['upcoming', 'active'] },
  }).lean();

  const batchCountMap = {};
  const openSeatsMap = {};
  for (const b of batches) {
    const cid = b.courseId.toString();
    batchCountMap[cid] = (batchCountMap[cid] || 0) + 1;
    openSeatsMap[cid] = (openSeatsMap[cid] || 0) + Math.max(0, (b.maxCapacity || 0) - (b.enrolledCount || 0));
  }

  const enriched = courses.map((c) => ({
    ...c,
    openBatchCount: batchCountMap[c._id.toString()] || 0,
    availableSeats: openSeatsMap[c._id.toString()] || 0,
  }));

  return ApiResponse.success(res, { data: enriched });
});

exports.getPublicCourseDetail = asyncHandler(async (req, res) => {
  const { slugOrId } = req.params;
  const center = await getPrimaryCenter();
  const isObjectId = /^[0-9a-fA-F]{24}$/.test(slugOrId);

  const course = await Course.findOne({
    centerId: center._id,
    isPublished: true,
    ...(isObjectId ? { _id: slugOrId } : { slug: slugOrId.toLowerCase() }),
  }).lean();

  if (!course) {
    throw new ApiError(404, 'Course not found');
  }

  const batches = await Batch.find({
    centerId: center._id,
    courseId: course._id,
    status: { $in: ['upcoming', 'active', 'full'] },
  })
    .populate('teacherIds', 'fullName')
    .sort({ startDate: 1 })
    .lean();

  return ApiResponse.success(res, {
    data: {
      course,
      batches: batches.map(serializeBatch),
    },
  });
});

exports.listPublicBatches = asyncHandler(async (req, res) => {
  const center = await getPrimaryCenter();
  const filter = {
    centerId: center._id,
    status: { $in: ['upcoming', 'active'] },
  };
  if (req.query.courseId) {
    filter.courseId = req.query.courseId;
  }

  const batches = await Batch.find(filter)
    .populate('courseId', 'title shortName code slug programType durationLabel totalFee registrationFee')
    .populate('teacherIds', 'fullName')
    .sort({ startDate: 1 })
    .lean();

  let list = batches.map(serializeBatch);
  if (req.query.openOnly === 'true') {
    list = list.filter((b) => b.availableSeats > 0);
  }

  return ApiResponse.success(res, { data: list });
});

exports.submitOnlineAdmission = asyncHandler(async (req, res) => {
  const center = await getPrimaryCenter();
  const {
    courseId,
    batchId,
    fullName,
    fatherName,
    motherName,
    dob,
    gender,
    mobile,
    email,
    address,
    state,
    district,
    qualification,
  } = req.body;

  const course = await Course.findOne({ _id: courseId, centerId: center._id, isPublished: true });
  if (!course) {
    throw new ApiError(404, 'Selected course was not found');
  }

  const batch = await Batch.findOne({ _id: batchId, centerId: center._id, courseId: course._id });
  if (!batch) {
    throw new ApiError(404, 'Selected batch does not belong to this course');
  }
  if (!['upcoming', 'active'].includes(batch.status)) {
    throw new ApiError(400, `Enrollment is closed for this batch (status: ${batch.status})`);
  }
  if ((batch.enrolledCount || 0) >= batch.maxCapacity) {
    throw new ApiError(400, 'Selected batch is already full. Please select another batch.');
  }

  const existingPending = await Admission.findOne({
    centerId: center._id,
    mobile: mobile.trim(),
    courseId: course._id,
    status: { $in: ['pending', 'under_review'] },
  });
  if (existingPending) {
    throw new ApiError(
      409,
      `An active application (${existingPending.admissionNumber}) for this course already exists for this mobile number`
    );
  }

  const count = await Admission.countDocuments();
  const year = new Date().getFullYear();
  const admissionNumber = `DCC-${year}-${String(count + 1).padStart(4, '0')}-${Math.floor(10 + Math.random() * 89)}`;

  const files = req.files || {};
  const photoFile = Array.isArray(files.photo) ? files.photo[0] : null;
  const docFiles = Array.isArray(files.documents) ? files.documents : [];

  const photoUrl = photoFile ? `/uploads/admissions/${photoFile.filename}` : '';
  const documentUrls = docFiles.map((f) => `/uploads/admissions/${f.filename}`);

  const admission = await Admission.create({
    centerId: center._id,
    admissionNumber,
    courseId: course._id,
    batchId: batch._id,
    fullName: fullName.trim(),
    fatherName: fatherName.trim(),
    motherName: (motherName || '').trim(),
    dob: dob.trim(),
    gender,
    mobile: mobile.trim(),
    email: (email || '').trim().toLowerCase(),
    address: address.trim(),
    state: state.trim(),
    district: district.trim(),
    qualification: qualification.trim(),
    photoUrl,
    documentUrls,
    feeAmount: course.totalFee || 0,
    registrationFee: course.registrationFee || 0,
    paymentStatus: 'pending',
    status: 'pending',
  });

  await admission.populate([
    { path: 'courseId', select: 'title shortName code durationLabel totalFee registrationFee' },
    { path: 'batchId', select: 'name code timing startDate' },
  ]);

  return ApiResponse.success(res, {
    statusCode: 201,
    message: `Admission application submitted! Reference No: ${admission.admissionNumber}`,
    data: admission,
  });
});

exports.trackAdmissionStatus = asyncHandler(async (req, res) => {
  const { admissionNumber, mobile } = req.query;
  if (!admissionNumber && !mobile) {
    throw new ApiError(400, 'Please enter either Admission Number or Mobile Number');
  }

  const filter = {};
  if (admissionNumber) filter.admissionNumber = String(admissionNumber).trim();
  if (mobile) filter.mobile = String(mobile).trim();

  const admission = await Admission.findOne(filter)
    .populate('courseId', 'title shortName code durationLabel totalFee')
    .populate('batchId', 'name code timing startDate status')
    .sort({ createdAt: -1 })
    .lean();

  if (!admission) {
    throw new ApiError(404, 'No admission application found matching these details');
  }

  const enrollment = await Enrollment.findOne({ admissionId: admission._id }).lean();

  return ApiResponse.success(res, {
    data: {
      admissionNumber: admission.admissionNumber,
      fullName: admission.fullName,
      mobile: admission.mobile,
      status: admission.status,
      paymentStatus: admission.paymentStatus,
      remarks: admission.remarks || '',
      course: admission.courseId,
      batch: admission.batchId,
      rollNumber: enrollment?.rollNumber || '',
      createdAt: admission.createdAt,
      reviewedAt: admission.reviewedAt,
    },
  });
});

// ---------------- STUDENT AUTHENTICATED ENDPOINTS ----------------

exports.getMyAcademics = asyncHandler(async (req, res) => {
  const [enrollments, admissions] = await Promise.all([
    Enrollment.find({ studentId: req.user.id })
      .populate('courseId', 'title shortName code durationLabel totalFee semesters cpctConfig academicRuleNotes')
      .populate({
        path: 'batchId',
        select: 'name code timing daysOfWeek startDate endDate roomName status teacherIds',
        populate: { path: 'teacherIds', select: 'fullName mobile' },
      })
      .sort({ enrolledAt: -1 })
      .lean(),
    Admission.find({
      $or: [{ studentUserId: req.user.id }, { mobile: req.user.mobile }],
    })
      .populate('courseId', 'title shortName code durationLabel totalFee')
      .populate('batchId', 'name code timing startDate')
      .sort({ createdAt: -1 })
      .lean(),
  ]);

  return ApiResponse.success(res, {
    data: {
      enrollments,
      admissions,
    },
  });
});

// ---------------- ADMIN MANAGEMENT ENDPOINTS ----------------

exports.adminListCourses = asyncHandler(async (_req, res) => {
  const center = await getPrimaryCenter();
  const courses = await Course.find({ centerId: center._id })
    .sort({ displayOrder: 1, createdAt: 1 })
    .lean();
  return ApiResponse.success(res, { data: courses });
});

exports.adminCreateCourse = asyncHandler(async (req, res) => {
  const center = await getPrimaryCenter();
  const {
    title,
    shortName,
    code,
    programType,
    durationLabel,
    totalFee,
    registrationFee,
    eligibility,
    description,
    highlights,
    semesters,
    cpctConfig,
    academicRuleNotes,
    isFeatured,
    isPublished,
  } = req.body;

  const cleanCode = String(code || title)
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_]+/g, '_');
  const slug = slugifyCourse(req.body.slug || title);

  const duplicate = await Course.findOne({
    centerId: center._id,
    $or: [{ code: cleanCode }, { slug }],
  });
  if (duplicate) {
    throw new ApiError(409, 'A course with this code or slug already exists');
  }

  const course = await Course.create({
    centerId: center._id,
    code: cleanCode,
    slug,
    title: title.trim(),
    shortName: (shortName || cleanCode).trim(),
    programType: programType || 'other',
    durationLabel: durationLabel.trim(),
    totalFee: Number(totalFee || 0),
    registrationFee: Number(registrationFee || 0),
    eligibility: (eligibility || '').trim(),
    description: (description || '').trim(),
    highlights: Array.isArray(highlights) ? highlights : [],
    semesters: Array.isArray(semesters) ? semesters : [],
    ...(cpctConfig ? { cpctConfig } : {}),
    ...(academicRuleNotes !== undefined ? { academicRuleNotes } : {}),
    isFeatured: isFeatured !== false,
    isPublished: isPublished !== false,
  });

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Course created successfully',
    data: course,
  });
});

exports.adminUpdateCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Course not found');
  }

  const fields = [
    'title',
    'shortName',
    'programType',
    'durationLabel',
    'eligibility',
    'description',
    'academicRuleNotes',
    'isFeatured',
    'isPublished',
  ];
  for (const field of fields) {
    if (req.body[field] !== undefined) {
      course[field] = req.body[field];
    }
  }
  if (req.body.totalFee !== undefined) course.totalFee = Number(req.body.totalFee);
  if (req.body.registrationFee !== undefined) course.registrationFee = Number(req.body.registrationFee);
  if (Array.isArray(req.body.highlights)) course.highlights = req.body.highlights;
  if (Array.isArray(req.body.semesters)) course.semesters = req.body.semesters;
  if (req.body.cpctConfig && typeof req.body.cpctConfig === 'object') {
    course.cpctConfig = { ...course.cpctConfig, ...req.body.cpctConfig };
  }

  await course.save();

  return ApiResponse.success(res, {
    message: 'Course updated successfully',
    data: course,
  });
});

exports.adminDeleteCourse = asyncHandler(async (req, res) => {
  const course = await Course.findById(req.params.id);
  if (!course) {
    throw new ApiError(404, 'Course not found');
  }

  await Promise.all([
    Enrollment.deleteMany({ courseId: course._id }),
    Admission.deleteMany({ courseId: course._id }),
    Batch.deleteMany({ courseId: course._id }),
    VideoLecture.updateMany({ courseId: course._id }, { $set: { courseId: null } }),
    StudyMaterial.updateMany({ courseId: course._id }, { $set: { courseId: null } }),
    Course.findByIdAndDelete(course._id),
  ]);

  return ApiResponse.success(res, {
    message: 'Course and all linked batches, admissions & enrollments deleted',
  });
});

exports.adminListBatches = asyncHandler(async (req, res) => {
  const center = await getPrimaryCenter();
  const filter = { centerId: center._id };
  if (req.query.courseId) filter.courseId = req.query.courseId;
  if (req.query.status) filter.status = req.query.status;

  const batches = await Batch.find(filter)
    .populate('courseId', 'title shortName code')
    .populate('teacherIds', 'fullName mobile')
    .sort({ startDate: -1, createdAt: -1 })
    .lean();

  return ApiResponse.success(res, { data: batches.map(serializeBatch) });
});

exports.adminCreateBatch = asyncHandler(async (req, res) => {
  const center = await getPrimaryCenter();
  const { courseId, name, code, startDate, endDate, timing, daysOfWeek, maxCapacity, roomName, status, teacherIds } =
    req.body;

  const course = await Course.findById(courseId);
  if (!course) {
    throw new ApiError(404, 'Course not found');
  }

  const parsedStart = new Date(startDate);
  const parsedEnd = endDate ? new Date(endDate) : null;
  if (parsedEnd && parsedEnd < parsedStart) {
    throw new ApiError(400, 'Batch end date cannot be earlier than start date');
  }

  const batch = await Batch.create({
    centerId: center._id,
    courseId: course._id,
    name: name.trim(),
    code: String(code || `${course.shortName}-${Date.now().toString().slice(-3)}`).trim().toUpperCase(),
    startDate: parsedStart,
    endDate: parsedEnd,
    timing: timing.trim(),
    daysOfWeek: (daysOfWeek || 'Mon - Sat').trim(),
    maxCapacity: Number(maxCapacity || 30),
    roomName: (roomName || 'Lab 1').trim(),
    status: status || 'active',
    teacherIds: Array.isArray(teacherIds) ? teacherIds : [],
  });

  await batch.populate('courseId', 'title shortName code');

  return ApiResponse.success(res, {
    statusCode: 201,
    message: 'Batch created successfully',
    data: serializeBatch(batch),
  });
});

exports.adminUpdateBatch = asyncHandler(async (req, res) => {
  const batch = await Batch.findById(req.params.id);
  if (!batch) {
    throw new ApiError(404, 'Batch not found');
  }

  const fields = ['name', 'timing', 'daysOfWeek', 'roomName', 'status'];
  for (const f of fields) {
    if (req.body[f] !== undefined) batch[f] = req.body[f];
  }
  if (req.body.courseId) batch.courseId = req.body.courseId;
  if (req.body.startDate) batch.startDate = new Date(req.body.startDate);
  if (req.body.endDate !== undefined) batch.endDate = req.body.endDate ? new Date(req.body.endDate) : null;
  if (batch.endDate && batch.startDate && batch.endDate < batch.startDate) {
    throw new ApiError(400, 'Batch end date cannot be earlier than start date');
  }
  if (req.body.maxCapacity !== undefined) {
    const cap = Number(req.body.maxCapacity);
    if (cap < batch.enrolledCount) {
      throw new ApiError(400, `Capacity cannot be less than currently enrolled students (${batch.enrolledCount})`);
    }
    batch.maxCapacity = cap;
    if (batch.enrolledCount >= batch.maxCapacity && batch.status === 'active') {
      batch.status = 'full';
    } else if (batch.enrolledCount < batch.maxCapacity && batch.status === 'full') {
      batch.status = 'active';
    }
  }
  if (Array.isArray(req.body.teacherIds)) batch.teacherIds = req.body.teacherIds;

  await batch.save();
  await batch.populate('courseId', 'title shortName code');

  return ApiResponse.success(res, {
    message: 'Batch updated successfully',
    data: serializeBatch(batch),
  });
});

exports.adminDeleteBatch = asyncHandler(async (req, res) => {
  const batch = await Batch.findById(req.params.id);
  if (!batch) {
    throw new ApiError(404, 'Batch not found');
  }

  await Promise.all([
    Enrollment.deleteMany({ batchId: batch._id }),
    Admission.deleteMany({ batchId: batch._id }),
    Batch.findByIdAndDelete(batch._id),
  ]);

  return ApiResponse.success(res, { message: 'Batch and linked enrollments deleted successfully' });
});

exports.adminDeleteAdmission = asyncHandler(async (req, res) => {
  const admission = await Admission.findById(req.params.id);
  if (!admission) {
    throw new ApiError(404, 'Admission application not found');
  }

  const enrollment = await Enrollment.findOne({ admissionId: admission._id });
  if (enrollment) {
    if (enrollment.status === 'active') {
      const batch = await Batch.findById(admission.batchId);
      if (batch) {
        batch.enrolledCount = Math.max(0, (batch.enrolledCount || 0) - 1);
        if (batch.status === 'full' && batch.enrolledCount < batch.maxCapacity) {
          batch.status = 'active';
        }
        await batch.save();
      }
    }
    await Enrollment.findByIdAndDelete(enrollment._id);
  }

  await Admission.findByIdAndDelete(admission._id);

  return ApiResponse.success(res, { message: 'Admission application deleted successfully' });
});

exports.adminListAdmissions = asyncHandler(async (req, res) => {
  const center = await getPrimaryCenter();
  const filter = { centerId: center._id };
  if (req.query.status) filter.status = req.query.status;
  if (req.query.courseId) filter.courseId = req.query.courseId;

  const admissions = await Admission.find(filter)
    .populate('courseId', 'title shortName code totalFee')
    .populate('batchId', 'name code timing maxCapacity enrolledCount status')
    .populate('studentUserId', 'fullName mobile isActive')
    .sort({ createdAt: -1 })
    .lean();

  return ApiResponse.success(res, { data: admissions });
});

exports.adminUpdateAdmissionStatus = asyncHandler(async (req, res) => {
  const { status, remarks, paymentStatus } = req.body;
  const admission = await Admission.findById(req.params.id);
  if (!admission) {
    throw new ApiError(404, 'Admission application not found');
  }

  const prevStatus = admission.status;
  if (paymentStatus && ['pending', 'paid', 'partial', 'refunded'].includes(paymentStatus)) {
    admission.paymentStatus = paymentStatus;
  }
  if (remarks !== undefined) {
    admission.remarks = String(remarks).trim();
  }

  let createdAccountPassword = '';

  if (status === 'approved' && prevStatus !== 'approved') {
    const batch = await Batch.findById(admission.batchId);
    if (!batch) {
      throw new ApiError(404, 'Linked batch not found');
    }
    if ((batch.enrolledCount || 0) >= batch.maxCapacity) {
      throw new ApiError(400, 'Cannot approve: linked batch is already at full capacity');
    }

    // 1. Find or create student account
    let studentUser = await User.findOne({ mobile: admission.mobile });
    if (!studentUser) {
      createdAccountPassword = admission.mobile;
      const passwordHash = await bcrypt.hash(createdAccountPassword, 12);
      studentUser = await User.create({
        fullName: admission.fullName,
        mobile: admission.mobile,
        passwordHash,
        role: 'student',
        centerId: admission.centerId,
        profilePhoto: admission.photoUrl || '',
        isActive: true,
      });
    } else if (!studentUser.isActive) {
      studentUser.isActive = true;
      await studentUser.save();
    }

    // 2. Create Enrollment if not present
    let enrollment = await Enrollment.findOne({
      studentId: studentUser._id,
      batchId: batch._id,
    });
    if (!enrollment) {
      let seq = (await Enrollment.countDocuments()) + 1;
      const yr = String(new Date().getFullYear()).slice(-2);
      let rollNumber = `DCC-${yr}-${String(seq).padStart(4, '0')}`;
      while (await Enrollment.exists({ rollNumber })) {
        seq += 1;
        rollNumber = `DCC-${yr}-${String(seq).padStart(4, '0')}`;
      }
      enrollment = await Enrollment.create({
        centerId: admission.centerId,
        studentId: studentUser._id,
        courseId: admission.courseId,
        batchId: batch._id,
        admissionId: admission._id,
        rollNumber,
        status: 'active',
      });

      batch.enrolledCount = (batch.enrolledCount || 0) + 1;
      if (batch.enrolledCount >= batch.maxCapacity) {
        batch.status = 'full';
      }
      await batch.save();
    }

    admission.studentUserId = studentUser._id;

    await notifyUser({
      userId: studentUser._id,
      title: 'Admission Approved!',
      body: `Your admission (${admission.admissionNumber}) has been confirmed. Roll No: ${enrollment.rollNumber}.`,
      type: 'announcement',
      referenceId: admission._id,
    });
  } else if (prevStatus === 'approved' && ['rejected', 'cancelled'].includes(status)) {
    const enrollment = await Enrollment.findOne({ admissionId: admission._id, status: 'active' });
    if (enrollment) {
      enrollment.status = 'dropped';
      await enrollment.save();

      const batch = await Batch.findById(admission.batchId);
      if (batch) {
        batch.enrolledCount = Math.max(0, (batch.enrolledCount || 0) - 1);
        if (batch.status === 'full' && batch.enrolledCount < batch.maxCapacity) {
          batch.status = 'active';
        }
        await batch.save();
      }
    }
  }

  admission.status = status;
  admission.reviewedBy = req.user.id;
  admission.reviewedAt = new Date();
  await admission.save();

  await admission.populate([
    { path: 'courseId', select: 'title shortName code totalFee' },
    { path: 'batchId', select: 'name code timing maxCapacity enrolledCount status' },
    { path: 'studentUserId', select: 'fullName mobile isActive' },
  ]);

  return ApiResponse.success(res, {
    message: createdAccountPassword
      ? `Admission approved! Student login created (Mobile: ${admission.mobile}, Initial Password: ${createdAccountPassword})`
      : `Admission marked as ${status}`,
    data: {
      admission,
      initialPassword: createdAccountPassword || undefined,
    },
  });
});
