const multer = require('multer');
const path = require('path');
const fs = require('fs');
const os = require('os');
const ApiError = require('../utils/ApiError');

const isServerless = Boolean(process.env.VERCEL);
const uploadsRoot = isServerless
  ? path.join(os.tmpdir(), 'dcc-uploads')
  : path.resolve(__dirname, '../../uploads');
const materialsDir = path.join(uploadsRoot, 'materials');
const avatarsDir = path.join(uploadsRoot, 'avatars');
const admissionsDir = path.join(uploadsRoot, 'admissions');

[materialsDir, avatarsDir, admissionsDir].forEach((dir) => {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
});

function createDiskStorage(targetDir, prefix) {
  return multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, targetDir),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `${prefix}-${uniqueSuffix}${ext}`);
    },
  });
}

const uploadMaterialPdf = multer({
  storage: createDiskStorage(materialsDir, 'material'),
  limits: { fileSize: 20 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (file.mimetype === 'application/pdf' || ext === '.pdf') {
      return cb(null, true);
    }
    return cb(new ApiError(400, 'Only PDF files are allowed for study materials'));
  },
});

const uploadAvatarImage = multer({
  storage: createDiskStorage(avatarsDir, 'avatar'),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowedMimes.includes(file.mimetype) || ['.jpg', '.jpeg', '.png', '.webp'].includes(ext)) {
      return cb(null, true);
    }
    return cb(new ApiError(400, 'Only JPG, PNG, or WEBP images are allowed'));
  },
});

const uploadAdmissionFiles = multer({
  storage: createDiskStorage(admissionsDir, 'admission'),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowedMimes = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (
      allowedMimes.includes(file.mimetype) ||
      ['.jpg', '.jpeg', '.png', '.webp', '.pdf'].includes(ext)
    ) {
      return cb(null, true);
    }
    return cb(new ApiError(400, 'Only JPG, PNG, WEBP images or PDF documents are allowed'));
  },
});

module.exports = { uploadMaterialPdf, uploadAvatarImage, uploadAdmissionFiles, uploadsRoot };
