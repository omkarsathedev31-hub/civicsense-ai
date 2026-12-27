import 'dotenv/config';
import path from 'node:path';

const env = process.env;
const number = (name, fallback) => {
  const v = env[name] ? Number(env[name]) : fallback;
  if (!Number.isFinite(v)) throw new Error(`${name} must be a number`);
  return v;
};

if (!env.DATABASE_URL) throw new Error('DATABASE_URL is missing. Copy backend/.env.example to backend/.env.');
if (!env.JWT_SECRET || env.JWT_SECRET.length < 32) {
  throw new Error('JWT_SECRET is missing or shorter than 32 characters. See backend/.env.example.');
}

export const config = {
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: number('PORT', 5000),
  jwtSecret: env.JWT_SECRET,
  jwtExpiresIn: env.JWT_EXPIRES_IN || '8h',
  corsOrigins: (env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  trustProxy: number('TRUST_PROXY_HOPS', 0),
  ai: {
    // A hosting platform may supply only the host name, which is then reached through HTTPS.
    url: (env.AI_SERVICE_URL || 'http://127.0.0.1:8000').replace(/^(?!https?:\/\/)/, 'https://').replace(/\/$/, ''),
    token: env.AI_SERVICE_TOKEN || '',
    timeoutMs: number('AI_TIMEOUT_MS', 30000),
  },
  // Free hosting deletes local files on every restart, so photos can be kept in PostgreSQL instead.
  storage: env.STORAGE === 'database' ? 'database' : 'disk',
  // Only for hosts whose edge always overwrites this header; otherwise visitors could forge it.
  clientIpHeader: (env.CLIENT_IP_HEADER || '').toLowerCase(),
  // Built website that the backend should serve itself (optional).
  webDir: env.WEB_DIR ? path.resolve(env.WEB_DIR) : null,
  tileOrigin: env.TILE_ORIGIN || 'https://tile.openstreetmap.org',
  keepAiAwake: env.AI_KEEP_AWAKE === 'true',
  uploadDir: path.resolve(env.UPLOAD_DIR || 'uploads'),
  timezone: env.REPORT_TIMEZONE || 'Asia/Kolkata',
  duplicates: {
    radiusM: number('DUPLICATE_RADIUS_M', 150),
    windowDays: number('DUPLICATE_WINDOW_DAYS', 60),
    threshold: number('DUPLICATE_THRESHOLD', 0.65),
  },
};
