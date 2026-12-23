import mongoose from 'mongoose';

let connected = false;
let attempted = false;

/**
 * Connect to MongoDB when MONGODB_URI is configured.
 * The app stays fully functional without a running MongoDB instance by
 * falling back to an in-memory store (see repositories/*).
 */
export async function connectDatabase() {
  if (attempted) return { connected, reason: 'already-attempted' };
  attempted = true;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    return { connected: false, reason: 'MONGODB_URI not set' };
  }

  try {
    await mongoose.connect(uri, {
      serverSelectionTimeoutMS: 2000,
      connectTimeoutMS: 2000
    });
    connected = true;
    return { connected: true, reason: 'connected' };
  } catch (error) {
    connected = false;
    return { connected: false, reason: error.message };
  }
}

export function isDatabaseConnected() {
  return connected && mongoose.connection.readyState === 1;
}

export async function disconnectDatabase() {
  if (isDatabaseConnected()) {
    await mongoose.disconnect();
    connected = false;
  }
}
