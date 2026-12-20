import dotenv from 'dotenv';
import connectDB from './config/db.js';
import app from './app.js';

dotenv.config();

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();
    app.listen(PORT, () => {
      console.log(`APIVault server running on port ${PORT}`);
    });
  } catch (err) {
    console.error('Failed to start APIVault server:', err.message);
    process.exit(1);
  }
};

startServer();
