/**
 * Creates or updates the database schema without wiping data:
 *  - the platform tables (workspaces, root account, sign-in directory)
 *  - every workspace's own schema / database file, plus any missing default workflows
 *
 *   npm run db:sync
 *
 * Run it once before the first deploy and again after any deploy that changes entities
 * (where DB_SYNCHRONIZE=false). A column removed or renamed in code is dropped from its
 * table, so back up before entity changes.
 */
import 'dotenv/config';

// Must be set before AppModule is imported: the config is read when the module loads.
process.env.DB_SYNCHRONIZE = 'true';

const { NestFactory } = await import('@nestjs/core');
const { DataSource } = await import('typeorm');
const { AppModule } = await import('../app.module.js');
const { Workspace } = await import('../modules/platform/entities/workspace.entity.js');
const { RootAdmin } = await import('../modules/platform/entities/root-admin.entity.js');
const { TenantConnections } = await import('../tenancy/tenant-connections.service.js');
const { WorkflowService } = await import('../modules/workflow/workflow.service.js');
const { OrganizationService } = await import('../modules/organization/organization.service.js');

// Booting the app with synchronize on applies the platform schema.
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
const platform = app.get(DataSource);
const connections = app.get(TenantConnections);
const workspaces = await platform.getRepository(Workspace).find({ order: { createdAt: 'ASC' } });
console.log(`Platform schema is up to date. Workspaces: ${workspaces.length}`);

for (const ws of workspaces) {
  await connections.createSchema(ws.dbKey);
  await connections.run(ws, async () => {
    await app.get(WorkflowService).ensureDefaultPolicies();
    await app.get(OrganizationService).getSettings();
  });
  console.log(`  • ${ws.name} (${ws.slug}) up to date`);
}

if (!(await platform.getRepository(RootAdmin).count())) {
  console.log('\nNo root account yet. Create it with:  npm run root:create');
}
await app.close();
