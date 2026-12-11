import type { EntityTarget, ObjectLiteral } from 'typeorm';

/**
 * Every entity registered with TenantOrmModule.forFeature. Each workspace gets its own
 * schema (Postgres) or database file (SQLite) holding exactly these tables.
 * Modules are imported before any workspace connection is opened, so the set is complete then.
 */
export const TENANT_ENTITIES = new Set<EntityTarget<ObjectLiteral>>();
