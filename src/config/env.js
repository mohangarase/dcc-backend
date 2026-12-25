const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  port: parseInt(process.env.PORT, 10) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  mongodbUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/dcc_db',
  useInMemoryDb: process.env.USE_IN_MEMORY_DB === 'true',
  jwtSecret: process.env.JWT_SECRET || 'dcc_dev_jwt_secret_key_change_in_prod',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '3650d',
  corsOrigins: (
    process.env.CORS_ORIGIN ||
    'http://localhost:5173,http://localhost:5174,https://dhakshita-computer-center.vercel.app,https://dhakshita-computer-center-admin.vercel.app'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  adminName: process.env.ADMIN_NAME || 'DCC Admin',
  adminMobile: process.env.ADMIN_MOBILE || '9999999999',
  adminPassword: process.env.ADMIN_PASSWORD || 'Admin@1234',
};

module.exports = env;
