import { Type } from 'class-transformer';
import {
  IsEmail,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { WorkspacePlan, WorkspaceStatus } from '../entities/workspace.entity.js';

const STRONG = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d).+$/;
const STRONG_MSG = 'Password must contain upper-case, lower-case and a number';

export class CreateWorkspaceDto {
  @IsString() @MinLength(2) @MaxLength(160) name: string;

  @IsOptional()
  @Matches(/^[a-z0-9][a-z0-9-]{1,58}[a-z0-9]$/, { message: 'Slug: 3-60 lower-case letters, numbers or dashes' })
  slug?: string;

  @IsOptional() @IsEnum(WorkspacePlan) plan?: WorkspacePlan;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1_000_000) seatLimit?: number | null;
  @IsOptional() @IsString() @MaxLength(80) industry?: string;
  @IsOptional() @IsString() @MaxLength(80) country?: string;
  @IsOptional() @IsString() @MaxLength(3) currency?: string;
  @IsOptional() @IsString() @MaxLength(60) timezone?: string;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string;

  /** The workspace's first super admin. */
  @IsString() @MinLength(1) @MaxLength(80) adminFirstName: string;
  @IsString() @MinLength(1) @MaxLength(80) adminLastName: string;
  @IsEmail() adminEmail: string;

  /** Optional; a temporary password is generated when omitted. */
  @IsOptional() @IsString() @MinLength(8) @Matches(STRONG, { message: STRONG_MSG }) adminPassword?: string;
}

export class UpdateWorkspaceDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) name?: string;
  @IsOptional() @IsEnum(WorkspacePlan) plan?: WorkspacePlan;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1_000_000) seatLimit?: number | null;
  @IsOptional() @IsString() @MaxLength(80) industry?: string | null;
  @IsOptional() @IsString() @MaxLength(80) country?: string | null;
  @IsOptional() @IsString() @MaxLength(160) contactName?: string | null;
  @IsOptional() @IsEmail() contactEmail?: string | null;
  @IsOptional() @IsString() @MaxLength(2000) notes?: string | null;
}

export class WorkspaceStatusDto {
  @IsEnum(WorkspaceStatus) status: WorkspaceStatus;
}

export class DeleteWorkspaceDto {
  /** Must repeat the workspace slug, to confirm. */
  @IsString() confirmSlug: string;
}

export class AddWorkspaceAdminDto {
  @IsString() @MinLength(1) @MaxLength(80) firstName: string;
  @IsString() @MinLength(1) @MaxLength(80) lastName: string;
  @IsEmail() email: string;
}

export class RootChangePasswordDto {
  @IsString() currentPassword: string;
  @IsString() @MinLength(10) @Matches(STRONG, { message: STRONG_MSG }) newPassword: string;
}

export class RootSetupDto {
  @IsEmail() email: string;
  @IsString() @MinLength(10) @Matches(STRONG, { message: STRONG_MSG }) password: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(120) name?: string;
}

export class RootProfileDto {
  @IsString() @MinLength(2) @MaxLength(120) name: string;
}

export class PlatformActivityQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 25;
  @IsOptional() @IsString() workspaceId?: string;
  @IsOptional() @IsString() action?: string;
}
