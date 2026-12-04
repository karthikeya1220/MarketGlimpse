// lib/env.ts
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  NEXT_PUBLIC_BASE_URL: z.string().url().default('http://localhost:3000'),
  BETTER_AUTH_SECRET: z.string().min(32).default('build-placeholder-min-32-characters-long-123'),
  BETTER_AUTH_URL: z.string().url().default('http://localhost:3000'),
  MONGODB_URI: z.string().regex(/^mongodb(\+srv)?:\/\//).default('mongodb://localhost:27017/build-placeholder'),
  FINNHUB_API_KEY: z.string().min(1).default('build-placeholder'),
  GEMINI_API_KEY: z.string().min(1).default('build-placeholder'),
  NODEMAILER_EMAIL: z.string().email().default('build@example.com'),
  NODEMAILER_PASSWORD: z.string().min(1).default('build-placeholder'),
  INNGEST_SIGNING_KEY: z.string().optional(),
  INNGEST_EVENT_KEY: z.string().optional(),
});

export type Env = z.infer<typeof envSchema>;

// Known placeholder values that must never be used in production runtime
const PLACEHOLDERS = new Set([
  'build-placeholder-min-32-characters-long-123',
  'build-placeholder',
  'build@example.com',
]);

let _env: Env | null = null;

function validateEnv(): Env {
  if (_env) return _env;

  try {
    const vercelHost =
      process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL;
    const vercelOrigin = vercelHost ? `https://${vercelHost}` : undefined;

    _env = envSchema.parse({
      ...process.env,
      NEXT_PUBLIC_BASE_URL: process.env.NEXT_PUBLIC_BASE_URL || vercelOrigin,
      BETTER_AUTH_URL: process.env.BETTER_AUTH_URL || vercelOrigin,
    });

    // At runtime in production, reject known placeholder values for core infra.
    // During `next build`, page data collection also sets NEXT_RUNTIME, so we check
    // for the absence of build-specific signals to distinguish build from runtime.
    const isBuild = process.env.npm_lifecycle_event === 'build' || process.argv.includes('build');
    const isRuntime = !!process.env.NEXT_RUNTIME && !isBuild;
    if (isRuntime && process.env.NODE_ENV === 'production') {
      const fatalKeys: string[] = [];
      if (PLACEHOLDERS.has(_env.BETTER_AUTH_SECRET)) fatalKeys.push('BETTER_AUTH_SECRET');
      if (PLACEHOLDERS.has(_env.MONGODB_URI)) fatalKeys.push('MONGODB_URI');
      if (fatalKeys.length > 0) {
        throw new Error(
          `🚨 FATAL: Core production env vars are using build placeholders: ${fatalKeys.join(', ')}. ` +
          `Set real values in your hosting platform's environment variables.`
        );
      }

      const warnKeys: string[] = [];
      if (PLACEHOLDERS.has(_env.FINNHUB_API_KEY)) warnKeys.push('FINNHUB_API_KEY');
      if (PLACEHOLDERS.has(_env.GEMINI_API_KEY)) warnKeys.push('GEMINI_API_KEY');
      if (PLACEHOLDERS.has(_env.NODEMAILER_PASSWORD)) warnKeys.push('NODEMAILER_PASSWORD');
      if (warnKeys.length > 0) {
        console.warn(
          `⚠️ Optional/feature env vars are using placeholders: ${warnKeys.join(', ')}. ` +
          `Affected features (market data, AI, or email) will be degraded until configured.`
        );
      }
    }

    if (process.env.NODE_ENV === 'development') {
      console.log('✅ Environment variables validated successfully');
    }

    return _env;
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error('\n❌ Invalid environment variables:\n');
      const zodError = error as z.ZodError<typeof envSchema>;
      zodError.issues.forEach((err) => {
        console.error(`  ❌ ${err.path.join('.')}: ${err.message}`);
      });
      console.error('\n💡 Please check your .env file and compare with .env.example\n');
    }
    throw error;
  }
}

// Lazy proxy: validates on first property access, not at import time.
export const env = new Proxy({} as Env, {
  get(_target, prop) {
    const validated = validateEnv();
    return validated[prop as keyof Env];
  },
});
