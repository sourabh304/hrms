import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlatformAuditLog } from '../modules/platform/entities/platform-audit-log.entity.js';
import { RootAdmin } from '../modules/platform/entities/root-admin.entity.js';
import { WorkspaceMember } from '../modules/platform/entities/workspace-member.entity.js';
import { Workspace } from '../modules/platform/entities/workspace.entity.js';
import { RootAuthService } from '../modules/platform/root-auth.service.js';
import { PlatformSchemaService } from './platform-schema.service.js';
import { TenantConnections } from './tenant-connections.service.js';
import { TenantMiddleware } from './tenant.middleware.js';
import { WorkspaceDirectory } from './workspace-directory.service.js';

/** Platform tables (default DataSource) and per-workspace connections. */
@Global()
@Module({
  imports: [
    TypeOrmModule.forFeature([Workspace, WorkspaceMember, RootAdmin, PlatformAuditLog]),
    JwtModule.register({}),
  ],
  providers: [PlatformSchemaService, TenantConnections, WorkspaceDirectory, TenantMiddleware, RootAuthService],
  exports: [TypeOrmModule, JwtModule, TenantConnections, WorkspaceDirectory, TenantMiddleware, RootAuthService],
})
export class TenancyModule {}
