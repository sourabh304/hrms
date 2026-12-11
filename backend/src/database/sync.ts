/**
 * Creates or updates the database schema from the entities, without wiping data,
 * then loads the default approval workflows when they are missing.
 *
 *   npm run db:sync
 *
 * Use it against a production database (e.g. Neon) where DB_SYNCHRONIZE=false: once
 * before the first deploy, and again after any deploy that changes entities.
 * Unlike `npm run seed`, it does not reset the database or add demo data. Note: a column
 * removed or renamed in code is dropped from its table, so back up before entity changes.
 */
import 'dotenv/config';

// Must be set before AppModule is imported: the config is read when the module loads.
process.env.DB_SYNCHRONIZE = 'true';

const { NestFactory } = await import('@nestjs/core');
const { AppModule } = await import('../app.module.js');

// Booting the app with synchronize on applies the schema;
// WorkflowService.onModuleInit then inserts any missing default policies.
const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
await app.close();
console.log('Schema is up to date and default workflows are in place.');
