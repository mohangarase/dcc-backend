const crypto = require('crypto');
const bcrypt = require('bcrypt');

const OTP_TTL_MINUTES = 10;

async function generateOtpForUser(user) {
  const otp = String(crypto.randomInt(100000, 1000000));
  user.resetOtpHash = await bcrypt.hash(otp, 10);
  user.resetOtpExpiresAt = new Date(Date.now() + OTP_TTL_MINUTES * 60 * 1000);
  await user.save();
  return otp;
}

async function verifyUserOtp(user, otp) {
  if (!user.resetOtpHash || !user.resetOtpExpiresAt) {
    return false;
  }
  if (user.resetOtpExpiresAt.getTime() < Date.now()) {
    return false;
  }
  return bcrypt.compare(String(otp), user.resetOtpHash);
}

module.exports = { generateOtpForUser, verifyUserOtp, OTP_TTL_MINUTES };
