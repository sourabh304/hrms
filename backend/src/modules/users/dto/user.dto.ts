import { ArrayNotEmpty, IsArray, IsBoolean, IsEnum, IsHexColor, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';
import { Permission, Role } from '../../../common/auth/roles.js';
import { PaginationQueryDto } from '../../../common/dto/pagination.dto.js';

export class UserQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsEnum(Role)
  role?: Role;

  @IsOptional()
  @IsUUID()
  customRoleId?: string;
}

export class UpdateRolesDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsEnum(Role, { each: true })
  roles: Role[];

  @IsOptional()
  @IsArray()
  @IsUUID('all', { each: true })
  customRoleIds?: string[];
}

export class CustomRoleDto {
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string | null;

  @IsOptional()
  @IsHexColor()
  color?: string;

  @IsArray()
  @IsEnum(Role, { each: true })
  inheritsRoles: Role[];

  @IsArray()
  @IsEnum(Permission, { each: true })
  permissions: Permission[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class UpdateUserStatusDto {
  @IsBoolean()
  isActive: boolean;
}
