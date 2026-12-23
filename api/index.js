const { connectDB } = require('../src/config/db');
const { ensureSeedData } = require('../src/utils/seedData');
const app = require('../src/app');

let initPromise = null;

function applyCorsHeaders(req, res) {
  const origin = req.headers.origin || '*';
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Vary', 'Origin');
  res.setHeader('Access-Control-Allow-Credentials', 'true');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With');
}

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
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    return res.status(204).end();
  }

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
