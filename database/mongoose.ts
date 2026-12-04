import mongoose from 'mongoose';
import { logger } from '@/lib/logger';
import { env } from '@/lib/env';

declare global {
  var mongooseCache: {
    conn: typeof mongoose | null;
    promise: Promise<typeof mongoose> | null;
  };
}

let cached = global.mongooseCache;

if (!cached) {
  cached = global.mongooseCache = { conn: null, promise: null };
}

export const connectToDatabase = async () => {
  if (cached.conn && mongoose.connection.readyState === 1) {
    return cached.conn;
  }

  if (!cached.promise) {
    const MONGODB_URI = env.MONGODB_URI;
    const opts = {
      bufferCommands: false,
      maxPoolSize: 10,
      minPoolSize: 0, // Serverless-friendly: avoid holding idle connections per lambda
      socketTimeoutMS: 45000,
      serverSelectionTimeoutMS: 5000,
      family: 4, // Use IPv4
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts);
  }

  try {
    cached.conn = await cached.promise;

    if (mongoose.connection.listenerCount('error') === 0) {
      mongoose.connection.on('error', (err) => {
        logger.error('MongoDB connection error', err);
      });
    }

    if (mongoose.connection.listenerCount('disconnected') === 0) {
      mongoose.connection.on('disconnected', () => {
        logger.warn('MongoDB disconnected');
        cached.conn = null;
        cached.promise = null;
      });
    }
  } catch (err) {
    cached.promise = null;
    throw err;
  }

  if (process.env.NODE_ENV === 'development') {
    logger.debug('Connected to database');
  }

  return cached.conn;
};
