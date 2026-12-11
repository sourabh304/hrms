import { AsyncLocalStorage } from 'node:async_hooks';
import { BadRequestException } from '@nestjs/common';
import type { DataSource } from 'typeorm';

/** The workspace a request (or a background job) is running for. */
export interface WorkspaceRef {
  id: string;
  name: string;
  slug: string;
  status: string;
  seatLimit: number | null;
  /** Postgres schema or SQLite file holding this workspace's tables. */
  dbKey: string;
}

export interface TenantStore {
  workspace: WorkspaceRef;
  dataSource: DataSource;
  /** Set when the platform root account is working inside this workspace. */
  impersonatedBy?: string | null;
}

const storage = new AsyncLocalStorage<TenantStore>();

/** Run `fn` with every tenant repository bound to the given workspace. */
export function runInTenant<T>(store: TenantStore, fn: () => T): T {
  return storage.run(store, fn);
}

export function currentTenant(): TenantStore | undefined {
  return storage.getStore();
}

export function requireTenant(): TenantStore {
  const store = storage.getStore();
  if (!store) throw new BadRequestException('No workspace selected for this request');
  return store;
}
