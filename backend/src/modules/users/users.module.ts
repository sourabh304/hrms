import { Module } from '@nestjs/common';
import { TenantOrmModule } from '../../tenancy/tenant-orm.module.js';
import { CustomRolesService } from './custom-roles.service.js';
import { CustomRole } from './entities/custom-role.entity.js';
import { User } from './entities/user.entity.js';
import { RolesController, UsersController } from './users.controller.js';
import { UsersService } from './users.service.js';

@Module({
  imports: [TenantOrmModule.forFeature([User, CustomRole])],
  controllers: [UsersController, RolesController],
  providers: [UsersService, CustomRolesService],
  exports: [UsersService],
})
export class UsersModule {}
