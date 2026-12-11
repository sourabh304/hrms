export type DbType = 'sqlite' | 'postgres';
export type FileStorage = 'disk' | 'database';

export default () => ({
  port: parseInt(process.env.PORT ?? '4400', 10),
  env: process.env.NODE_ENV ?? 'development',
  /** Trust X-Forwarded-For (on by default on Vercel) so rate limits see the real client IP. */
  trustProxy: (process.env.TRUST_PROXY ?? (process.env.VERCEL ? 'true' : 'false')) === 'true',
  corsOrigin: (process.env.CORS_ORIGIN ?? 'http://localhost:3000')
    .split(',')
    .map((o) => o.trim()),
  db: {
    type: (process.env.DB_TYPE ?? 'sqlite') as DbType,
    sqlitePath: process.env.DB_SQLITE_PATH ?? 'data/segue-hrms.sqlite',
    url: process.env.DATABASE_URL,
    synchronize: (process.env.DB_SYNCHRONIZE ?? 'true') === 'true',
    logging: process.env.DB_LOGGING === 'true',
    /** Max connections per server instance. Keep small on serverless (each instance has its own pool). */
    poolMax: parseInt(process.env.DB_POOL_MAX ?? '10', 10),
  },
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret',
    refreshSecret: process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret',
    accessTtl: process.env.JWT_ACCESS_TTL ?? '15m',
    refreshTtl: process.env.JWT_REFRESH_TTL ?? '7d',
  },
  cookies: {
    secure: process.env.COOKIE_SECURE === 'true',
  },
  uploads: {
    /** disk = UPLOAD_DIR on the server; database = file bytes stored in the DB (needed on Vercel). */
    storage: (process.env.FILE_STORAGE ?? 'disk') as FileStorage,
    dir: process.env.UPLOAD_DIR ?? 'uploads',
    maxBytes: parseInt(process.env.MAX_UPLOAD_MB ?? '10', 10) * 1024 * 1024,
  },
});
