import { DynamicModule, Module, Provider } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository, type EntityTarget, type ObjectLiteral } from 'typeorm';
import { currentTenant, requireTenant } from './tenant-context.js';
import { TENANT_ENTITIES } from './tenant-entities.js';

const REPO_FIELDS = new Set(['manager', 'metadata', 'target', 'queryRunner']);

/**
 * A repository whose every property is resolved against the current workspace's
 * DataSource at call time. Services keep using `@InjectRepository(Entity)` unchanged,
 * and data from one workspace can never be read through another workspace's request.
 */
function tenantRepository<T extends ObjectLiteral>(entity: EntityTarget<T>): Repository<T> {
  return new Proxy({} as Repository<T>, {
    get(_target, prop) {
      // Nest inspects providers at start-up, outside any workspace: answer those lookups quietly.
      if (!currentTenant()) {
        if (typeof prop === 'symbol' || !(prop in Repository.prototype || REPO_FIELDS.has(prop))) return undefined;
        if (typeof (Repository.prototype as unknown as Record<string, unknown>)[prop] === 'function') {
          return () => requireTenant();
        }
      }
      const repo = requireTenant().dataSource.getRepository(entity) as unknown as Record<PropertyKey, unknown>;
      const value = repo[prop];
      return typeof value === 'function' ? (value as (...a: unknown[]) => unknown).bind(repo) : value;
    },
  });
}

/** Drop-in replacement for `TypeOrmModule.forFeature` for workspace-scoped entities. */
@Module({})
export class TenantOrmModule {
  static forFeature(entities: EntityTarget<ObjectLiteral>[]): DynamicModule {
    const providers: Provider[] = entities.map((entity) => {
      TENANT_ENTITIES.add(entity);
      return { provide: getRepositoryToken(entity as never), useValue: tenantRepository(entity) };
    });
    return { module: TenantOrmModule, providers, exports: providers };
  }
}
