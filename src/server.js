const http = require('http');
const env = require('./config/env');
const { connectDB, disconnectDB } = require('./config/db');
const { ensureSeedData } = require('./utils/seedData');
const app = require('./app');
const { initWebRtcSignaling } = require('./services/webrtcSignaling.service');

let server;

async function startServer() {
  try {
    await connectDB();
    await ensureSeedData();

    server = http.createServer(app);
    initWebRtcSignaling(server);

    server.listen(env.port, '0.0.0.0', () => {
      console.log(`[Server] DCC Backend API & WebRTC Signaling running at http://localhost:${env.port}`);
    });
  } catch (error) {
    console.error('[Server] Startup failed:', error);
    process.exit(1);
  }
}

async function shutdown() {
  console.log('[Server] Shutting down gracefully...');
  if (server) {
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
  } else {
    await disconnectDB();
    process.exit(0);
  }
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

startServer();
