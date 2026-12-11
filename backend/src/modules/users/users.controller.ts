import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { Permission, PERMISSION_CATALOG, Role, ROLE_DESCRIPTIONS, ROLE_PERMISSIONS } from '../../common/auth/roles.js';
import { CurrentUser, RequirePermissions } from '../../common/decorators/index.js';
import { CustomRolesService } from './custom-roles.service.js';
import { CustomRoleDto, UpdateRolesDto, UpdateUserStatusDto, UserQueryDto } from './dto/user.dto.js';
import { UsersService } from './users.service.js';

@ApiTags('Users & Access')
@RequirePermissions(Permission.USER_MANAGE)
@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  list(@Query() query: UserQueryDto) {
    return this.users.list(query);
  }

  @Patch(':id/roles')
  updateRoles(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateRolesDto, @CurrentUser() actor: AuthUser) {
    return this.users.updateAccess(id, dto, actor);
  }

  @Patch(':id/status')
  setStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserStatusDto, @CurrentUser() actor: AuthUser) {
    return this.users.setActive(id, dto.isActive, actor);
  }

  @Post(':id/reset-password')
  resetPassword(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() actor: AuthUser) {
    return this.users.resetPassword(id, actor);
  }
}

@ApiTags('Users & Access')
@Controller('roles')
export class RolesController {
  constructor(private readonly customRoles: CustomRolesService) {}

  /** Built-in roles, custom roles and the permission catalog for the admin screens. */
  @RequirePermissions(Permission.USER_MANAGE)
  @Get()
  async overview() {
    return {
      builtIn: Object.values(Role).map((role) => ({
        role,
        description: ROLE_DESCRIPTIONS[role],
        permissions: ROLE_PERMISSIONS[role],
      })),
      custom: await this.customRoles.list(),
      permissions: PERMISSION_CATALOG,
    };
  }

  @RequirePermissions(Permission.ROLE_MANAGE)
  @Post('custom')
  create(@Body() dto: CustomRoleDto) {
    return this.customRoles.create(dto);
  }

  @RequirePermissions(Permission.ROLE_MANAGE)
  @Patch('custom/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: CustomRoleDto) {
    return this.customRoles.update(id, dto);
  }

  @RequirePermissions(Permission.ROLE_MANAGE)
  @Delete('custom/:id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string) {
    return this.customRoles.remove(id);
  }
}
