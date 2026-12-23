const { connectDB } = require('../src/config/db');
const { ensureSeedData } = require('../src/utils/seedData');
const app = require('../src/app');

let initPromise = null;

async function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await connectDB();
      await ensureSeedData();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

module.exports = async function handler(req, res) {
  try {
    await ensureInitialized();
    return app(req, res);
  } catch (err) {
    console.error('[Vercel] Initialization error:', err.message);
    return res.status(503).json({
      success: false,
      message: 'Database connection failed. Verify MONGODB_URI and MongoDB Atlas Network Access (0.0.0.0/0).',
      error: err.message,
    });
  }
};
