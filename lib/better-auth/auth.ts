import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { connectToDatabase } from '@/database/mongoose';
import { nextCookies } from 'better-auth/next-js';
import { env } from '@/lib/env';

function resolveBaseURL(): string {
  if (process.env.BETTER_AUTH_URL) return process.env.BETTER_AUTH_URL;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return env.BETTER_AUTH_URL;
}

function resolveTrustedOrigins(): string[] {
  const origins = new Set<string>([
    env.BETTER_AUTH_URL,
    env.NEXT_PUBLIC_BASE_URL,
    resolveBaseURL(),
    'https://*.vercel.app',
  ]);
  if (process.env.VERCEL_URL) origins.add(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    origins.add(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  }
  return Array.from(origins).filter(Boolean);
}

function createAuth(
  db: NonNullable<Awaited<ReturnType<typeof connectToDatabase>>['connection']['db']>
) {
  return betterAuth({
    database: mongodbAdapter(db),
    secret: env.BETTER_AUTH_SECRET,
    baseURL: resolveBaseURL(),
    trustedOrigins: resolveTrustedOrigins(),
    emailAndPassword: {
      enabled: true,
      disableSignUp: false,
      requireEmailVerification: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      autoSignIn: true,
    },
    plugins: [nextCookies()],
  });
}

type AuthInstance = ReturnType<typeof createAuth>;
let authInstance: AuthInstance | null = null;
let authPromise: Promise<AuthInstance> | null = null;

/**
 * Lazily initializes and caches the Better Auth instance after connecting to MongoDB.
 * Avoids top-level await so module imports never crash during build or cold-start errors.
 */
export async function getAuth(): Promise<AuthInstance> {
  if (authInstance) return authInstance;

  if (!authPromise) {
    authPromise = (async () => {
      const mongoose = await connectToDatabase();
      const db = mongoose.connection.db;
      if (!db) throw new Error('MongoDB connection not found');
      authInstance = createAuth(db);
      return authInstance;
    })().catch((err) => {
      authPromise = null;
      throw err;
    });
  }

  return authPromise;
}
