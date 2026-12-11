# Segue HRMS — API

NestJS 12 (ESM) + TypeORM. See the [root README](../README.md) for setup, architecture, the root account and workspaces.

```bash
npm run start:dev   # http://localhost:4400/api/v1 — Swagger at /api/docs
npm run db:sync     # create/update platform + workspace tables (keeps data)
npm run root:create # create the root account (prints a temporary password)
npm test            # unit tests (Vitest)
```

Feature modules register entities with `TenantOrmModule.forFeature` (not `TypeOrmModule`): repositories
resolve to the current request's workspace (`src/tenancy/`). Platform entities live in `src/modules/platform/`.

Each feature lives in `src/modules/<feature>/` with its own `entities/`, `dto/`, service, controller and module.
Relative imports use `.js` suffixes (Node ESM), and entity relation properties use TypeORM's `Relation<T>`
wrapper with `import type` to avoid ESM circular-import issues.
