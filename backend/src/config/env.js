/**
 * Runtime environment validation (ADD D-24, spec 01 §1.3.5).
 *
 * Only the *runtime* variables are validated here. The seed script validates
 * ADMIN_* separately (BE-02) so `npm start`/tests never require seed values.
 *
 * Fail fast with a readable message — never boot with a partial config.
 */
require('dotenv').config();

const { z } = require('zod');

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGO_URI: z
    .string()
    .min(1, 'MONGO_URI is required')
    .regex(/^mongodb(\+srv)?:\/\//, 'MONGO_URI must start with mongodb:// or mongodb+srv://'),
  JWT_SECRET: z.string().min(32, 'JWT_SECRET must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('8h'),
  CORS_ORIGIN: z.string().min(1).default('http://localhost:5173'),
  UPLOAD_DIR: z.string().min(1).default('./uploads'),
  MAX_FILE_SIZE_BYTES: z.coerce.number().int().positive().default(5242880),
  MAX_FILES_PER_UPLOAD: z.coerce.number().int().min(1).max(3).default(3),
  REOPEN_WINDOW_DAYS: z.coerce.number().int().positive().default(7),
  MAX_REOPENS_ALLOWED: z.coerce.number().int().min(0).default(2),
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),
  // Optional test/ops overrides for the global limiter (not part of D-24).
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  RATE_LIMIT_WINDOW_MS: z.coerce
    .number()
    .int()
    .positive()
    .default(15 * 60 * 1000),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const lines = parsed.error.issues.map((issue) => {
    const key = issue.path.join('.') || '(root)';
    return `  - ${key}: ${issue.message}`;
  });
  process.stderr.write(
    `[env] Invalid environment configuration. Fix the following and restart:\n${lines.join('\n')}\n` +
      'See backend/.env.example for the complete list of variables.\n'
  );
  process.exit(1);
}

const env = Object.freeze({
  ...parsed.data,
  CORS_ORIGINS: parsed.data.CORS_ORIGIN.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
});

module.exports = env;
