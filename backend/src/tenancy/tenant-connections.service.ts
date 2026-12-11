import { mkdirSync, rmSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { Injectable, Logger, OnApplicationShutdown } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, DataSourceOptions, Repository } from 'typeorm';
import type { DbType } from '../config/configuration.js';
import { Workspace } from '../modules/platform/entities/workspace.entity.js';
import { runInTenant, TenantStore, WorkspaceRef } from './tenant-context.js';
import { TENANT_ENTITIES } from './tenant-entities.js';

const DB_KEY = /^ws_[a-z0-9_]{4,59}$/;
const CACHE_MS = 30_000;

export function toWorkspaceRef(w: Workspace): WorkspaceRef {
  return { id: w.id, name: w.name, slug: w.slug, status: w.status, seatLimit: w.seatLimit, dbKey: w.dbKey };
}

/**
 * Opens one TypeORM DataSource per workspace (a Postgres schema, or an SQLite file in dev)
 * and keeps it for reuse. The platform tables live in the default DataSource.
 */
@Injectable()
export class TenantConnections implements OnApplicationShutdown {
  private readonly logger = new Logger(TenantConnections.name);
  private readonly sources = new Map<string, Promise<DataSource>>();
  private readonly lookups = new Map<string, { at: number; value: Workspace | null }>();

  constructor(
    private readonly config: ConfigService,
    @InjectDataSource() private readonly platform: DataSource,
    @InjectRepository(Workspace) private readonly workspaces: Repository<Workspace>,
  ) {}

  get dbType(): DbType {
    return this.config.get<DbType>('db.type') ?? 'sqlite';
  }

  // ── Workspace lookup (cached briefly: it runs on every request) ──

  async findWorkspace(by: { id?: string; slug?: string }): Promise<Workspace | null> {
    const key = by.id ? `id:${by.id}` : `slug:${by.slug?.toLowerCase()}`;
    const hit = this.lookups.get(key);
    if (hit && Date.now() - hit.at < CACHE_MS) return hit.value;
    const value = by.id
      ? await this.workspaces.findOne({ where: { id: by.id } })
      : await this.workspaces.findOne({ where: { slug: (by.slug ?? '').toLowerCase() } });
    this.lookups.set(key, { at: Date.now(), value });
    return value;
  }

  /** Forget cached lookups after a workspace changes. */
  invalidate(workspace?: Pick<Workspace, 'id' | 'slug'>) {
    if (!workspace) return this.lookups.clear();
    this.lookups.delete(`id:${workspace.id}`);
    this.lookups.delete(`slug:${workspace.slug}`);
  }

  // ── DataSources ──

  private options(dbKey: string, synchronize: boolean): DataSourceOptions {
    if (!DB_KEY.test(dbKey)) throw new Error(`Invalid workspace database key: ${dbKey}`);
    const entities = [...TENANT_ENTITIES] as DataSourceOptions['entities'];
    const logging = this.config.get<boolean>('db.logging');
    if (this.dbType === 'postgres') {
      return {
        type: 'postgres',
        url: this.config.get<string>('db.url'),
        schema: dbKey,
        entities,
        synchronize,
        logging,
        extra: { max: this.config.get<number>('db.poolMax'), idleTimeoutMillis: 10_000 },
      };
    }
    return { type: 'better-sqlite3', database: this.sqliteFile(dbKey), entities, synchronize, logging };
  }

  private sqliteFile(dbKey: string) {
    const platformFile = this.config.get<string>('db.sqlitePath') ?? 'data/segue-hrms.sqlite';
    const dir = join(dirname(resolve(platformFile)), 'workspaces');
    mkdirSync(dir, { recursive: true });
    return join(dir, `${dbKey}.sqlite`);
  }

  /** The workspace's DataSource, opened on first use. */
  dataSource(dbKey: string): Promise<DataSource> {
    let pending = this.sources.get(dbKey);
    if (!pending) {
      const sync = this.config.get<boolean>('db.synchronize') ?? false;
      pending = new DataSource(this.options(dbKey, sync)).initialize();
      pending.catch(() => this.sources.delete(dbKey));
      this.sources.set(dbKey, pending);
    }
    return pending;
  }

  async storeFor(workspace: Workspace, impersonatedBy?: string | null): Promise<TenantStore> {
    return { workspace: toWorkspaceRef(workspace), dataSource: await this.dataSource(workspace.dbKey), impersonatedBy };
  }

  /** Run `fn` inside the given workspace (for logins, provisioning, scripts and platform stats). */
  async run<T>(workspace: Workspace, fn: () => Promise<T>, impersonatedBy?: string | null): Promise<T> {
    return runInTenant(await this.storeFor(workspace, impersonatedBy), fn);
  }

  /** Create the schema (Postgres) and all tables for a workspace. Safe to run again. */
  async createSchema(dbKey: string): Promise<DataSource> {
    if (!DB_KEY.test(dbKey)) throw new Error(`Invalid workspace database key: ${dbKey}`);
    if (this.dbType === 'postgres') await this.platform.query(`CREATE SCHEMA IF NOT EXISTS "${dbKey}"`);
    const ds = await this.dataSource(dbKey);
    await ds.synchronize();
    return ds;
  }

  /** Permanently delete a workspace's tables and data. */
  async dropSchema(dbKey: string) {
    if (!DB_KEY.test(dbKey)) throw new Error(`Invalid workspace database key: ${dbKey}`);
    await this.close(dbKey);
    if (this.dbType === 'postgres') {
      await this.platform.query(`DROP SCHEMA IF EXISTS "${dbKey}" CASCADE`);
    } else {
      rmSync(this.sqliteFile(dbKey), { force: true });
    }
  }

  async close(dbKey: string) {
    const pending = this.sources.get(dbKey);
    this.sources.delete(dbKey);
    const ds = await pending?.catch(() => null);
    if (ds?.isInitialized) await ds.destroy();
  }

  async onApplicationShutdown() {
    await Promise.all([...this.sources.keys()].map((k) => this.close(k).catch((e) => this.logger.warn(e))));
  }
}
