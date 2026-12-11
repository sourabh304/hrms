import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { EmployeesModule } from '../employees/employees.module.js';
import { OrganizationModule } from '../organization/organization.module.js';
import { UsersModule } from '../users/users.module.js';
import { WorkflowModule } from '../workflow/workflow.module.js';
import { PlatformController } from './platform.controller.js';
import { PlatformService } from './platform.service.js';
import { RootAuthGuard } from './root-auth.guard.js';

/** Root console. Platform tables and RootAuthService come from the global TenancyModule. */
@Module({
  imports: [AuthModule, UsersModule, EmployeesModule, OrganizationModule, WorkflowModule],
  controllers: [PlatformController],
  providers: [PlatformService, RootAuthGuard],
})
export class PlatformModule {}
