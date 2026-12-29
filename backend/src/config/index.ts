import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
dotenv.config();

// --- Environment Validation ---
// Fail fast if critical secrets are missing or insecure.
const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret.length < 32) {
  console.error(
    '[FATAL] SESSION_SECRET environment variable is missing or too short (minimum 32 characters).\n' +
    'Set it in your .env file. Example:\n' +
    '  SESSION_SECRET="your-random-secret-at-least-32-characters-long"\n' +
    'Generate one with: node -e "console.log(require(\'crypto\').randomBytes(48).toString(\'hex\'))"'
  );
  process.exit(1);
}

if (!process.env.DATABASE_URL) {
  console.error('[FATAL] DATABASE_URL environment variable is not set.');
  process.exit(1);
}

const isProduction = process.env.NODE_ENV === 'production';
if (isProduction && !process.env.CORS_ORIGIN) {
  console.error('[FATAL] CORS_ORIGIN environment variable must be set in production.');
  process.exit(1);
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  databaseUrl: process.env.DATABASE_URL,
  corsOrigin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  sessionSecret,
  isProduction,
};
