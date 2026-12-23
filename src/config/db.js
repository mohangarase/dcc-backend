const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;
let connectionPromise = null;

/**
 * Connect to MongoDB using MONGODB_URI (reusing cached connection in serverless
 * environments like Vercel), or start an in-memory MongoDB instance when
 * USE_IN_MEMORY_DB=true in non-production environments.
 */
async function connectDB() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  mongoose.set('strictQuery', true);

  connectionPromise = (async () => {
    let uri = env.mongodbUri;

    if (env.useInMemoryDb && env.nodeEnv !== 'production') {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri('dcc_db');
      console.log(`[DB] Running local in-memory MongoDB instance at ${uri}`);
    }

    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 5000,
    });
    console.log(`[DB] MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
    return mongoose.connection;
  })();

  try {
    return await connectionPromise;
  } catch (error) {
    connectionPromise = null;
    throw error;
  }
}

async function disconnectDB() {
  connectionPromise = null;
  await mongoose.disconnect();
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = { connectDB, disconnectDB };
