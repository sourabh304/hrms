import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';

/**
 * On a fresh database (e.g. Neon right after deploy, where DB_SYNCHRONIZE=false), create the
 * platform tables (workspaces, workspace_members, root_admins, platform_audit_logs) so the
 * app works without running `npm run db:sync` first. Only runs when one of them is missing,
 * and only touches the platform tables; workspace schemas are created when a workspace is.
 */
@Injectable()
export class PlatformSchemaService implements OnModuleInit {
  private readonly logger = new Logger(PlatformSchemaService.name);

  constructor(@InjectDataSource() private readonly ds: DataSource) {}

  async onModuleInit() {
    const tables = this.ds.entityMetadatas.map((m) => m.tablePath);
    const runner = this.ds.createQueryRunner();
    try {
      const missing: string[] = [];
      for (const t of tables) if (!(await runner.hasTable(t))) missing.push(t);
      if (missing.length === 0) return;
      this.logger.log(`Creating missing platform tables: ${missing.join(', ')}`);
      await this.ds.synchronize();
    } finally {
      await runner.release();
    }
  }
}
