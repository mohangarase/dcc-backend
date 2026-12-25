const CenterSettings = require('../models/CenterSettings');
const ApiError = require('../utils/ApiError');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

function normalizePhoneInput(value, { stripPlus = false } = {}) {
  const cleaned = String(value || '')
    .trim()
    .replace(/[\s()-]/g, '');
  if (stripPlus) {
    let digits = cleaned.replace(/^\+/, '').replace(/\D/g, '');
    // Default to India country code if 10-digit mobile number is entered
    if (digits.length === 10) {
      digits = `91${digits}`;
    }
    return digits;
  }
  return cleaned;
}

async function getOrCreateSettings() {
  let doc = await CenterSettings.findOne({ key: 'default' }).lean();
  if (!doc) {
    const created = await CenterSettings.create({ key: 'default' });
    doc = created.toObject();
  }
  return doc;
}

exports.getPublicSettings = asyncHandler(async (_req, res) => {
  const settings = await getOrCreateSettings();
  return ApiResponse.success(res, {
    data: {
      centerName: settings.centerName,
      address: settings.address,
      timings: settings.timings,
      callNumber: settings.callNumber,
      whatsappNumber: settings.whatsappNumber,
      supportEmail: settings.supportEmail || '',
      aboutText: settings.aboutText || '',
      directorName: settings.directorName || '',
      establishedYear: settings.establishedYear || '',
    },
  });
});

exports.adminUpdateSettings = asyncHandler(async (req, res) => {
  const {
    centerName,
    address,
    timings,
    callNumber,
    whatsappNumber,
    supportEmail,
    aboutText,
    directorName,
    establishedYear,
  } = req.body;

  const normalizedCall = normalizePhoneInput(callNumber);
  const normalizedWhatsapp = normalizePhoneInput(whatsappNumber, { stripPlus: true });

  if (!normalizedCall || normalizedCall.replace(/\D/g, '').length < 7) {
    throw new ApiError(400, 'Please enter a valid Call phone number');
  }
  if (!normalizedWhatsapp || normalizedWhatsapp.length < 10) {
    throw new ApiError(400, 'Please enter a valid WhatsApp number (10+ digits)');
  }

  const updated = await CenterSettings.findOneAndUpdate(
    { key: 'default' },
    {
      $set: {
        centerName: (centerName || 'Dhakshita Computer Center').trim(),
        address: (address || '').trim(),
        timings: (timings || '').trim(),
        callNumber: normalizedCall,
        whatsappNumber: normalizedWhatsapp,
        supportEmail: (supportEmail || '').trim(),
        ...(aboutText !== undefined ? { aboutText: String(aboutText).trim() } : {}),
        ...(directorName !== undefined ? { directorName: String(directorName).trim() } : {}),
        ...(establishedYear !== undefined
          ? { establishedYear: String(establishedYear).trim() }
          : {}),
      },
    },
    { upsert: true, new: true }
  ).lean();

  return ApiResponse.success(res, {
    message: 'Contact & WhatsApp settings updated successfully',
    data: {
      centerName: updated.centerName,
      address: updated.address,
      timings: updated.timings,
      callNumber: updated.callNumber,
      whatsappNumber: updated.whatsappNumber,
      supportEmail: updated.supportEmail || '',
      aboutText: updated.aboutText || '',
      directorName: updated.directorName || '',
      establishedYear: updated.establishedYear || '',
    },
  });
});
