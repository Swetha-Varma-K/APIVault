import dotenv from 'dotenv';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import connectDB from './config/db.js';
import app from './app.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

export const registerShutdownHandlers = (
  httpServer,
  { processRef = process, disconnect = () => mongoose.disconnect() } = {},
) => {
  let shuttingDown = false;

  const shutdown = (signal) => {
    if (shuttingDown) {
      return;
    }

    shuttingDown = true;
    console.log(`Received ${signal}; shutting down APIVault`);
    httpServer.close(async (closeError) => {
      if (closeError) {
        console.error('Failed to close HTTP server:', closeError.message);
      }

      try {
        await disconnect();
        processRef.exitCode = closeError ? 1 : 0;
      } catch (err) {
        console.error('Failed to disconnect MongoDB:', err.message);
        processRef.exitCode = 1;
      }
    });
  };

  processRef.on('SIGINT', () => shutdown('SIGINT'));
  processRef.on('SIGTERM', () => shutdown('SIGTERM'));
};

export const startServer = async ({ processRef = process } = {}) => {
  try {
    await connectDB();
    const httpServer = app.listen(PORT, () => {
      console.log(`APIVault server running on port ${PORT}`);
    });
    registerShutdownHandlers(httpServer, { processRef });
  } catch (err) {
    console.error('Failed to start APIVault server:', err.message);
    processRef.exit(1);
  }
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  startServer();
}
