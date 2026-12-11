import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import type { DbType } from '../config/configuration.js';

export function buildTypeOrmOptions(config: ConfigService): TypeOrmModuleOptions {
  const type = config.get<DbType>('db.type');
  const shared = {
    autoLoadEntities: true,
    synchronize: config.get<boolean>('db.synchronize'),
    logging: config.get<boolean>('db.logging'),
    // On Vercel a request must finish within maxDuration: fail fast instead of
    // TypeORM's default 9 retries x 3 s.
    ...(process.env.VERCEL ? { retryAttempts: 1, retryDelay: 1000 } : {}),
  };

  if (type === 'postgres') {
    // Neon: use the pooled connection string with ?sslmode=require — pg reads SSL from the URL.
    return {
      type: 'postgres',
      url: config.get<string>('db.url'),
      extra: { max: config.get<number>('db.poolMax'), idleTimeoutMillis: 10_000 },
      ...shared,
    };
  }

  const database = config.get<string>('db.sqlitePath')!;
  mkdirSync(dirname(database), { recursive: true });
  return { type: 'better-sqlite3', database, ...shared };
}
