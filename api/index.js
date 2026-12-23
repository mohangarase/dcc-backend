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
  await ensureInitialized();
  return app(req, res);
};
