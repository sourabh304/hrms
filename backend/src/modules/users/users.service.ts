import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import { In, Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { effectiveAccess, Role } from '../../common/auth/roles.js';
import { paginated, skipOf } from '../../common/dto/pagination.dto.js';
import { requireTenant } from '../../tenancy/tenant-context.js';
import { WorkspaceDirectory } from '../../tenancy/workspace-directory.service.js';
import { UserQueryDto } from './dto/user.dto.js';
import { CustomRole } from './entities/custom-role.entity.js';
import { User } from './entities/user.entity.js';

const BCRYPT_ROUNDS = 10;

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly repo: Repository<User>,
    @InjectRepository(CustomRole) private readonly customRoles: Repository<CustomRole>,
    private readonly directory: WorkspaceDirectory,
  ) {}

  hashPassword(password: string) {
    return bcrypt.hash(password, BCRYPT_ROUNDS);
  }

  verifyPassword(password: string, hash: string) {
    return bcrypt.compare(password, hash);
  }

  findByEmailWithSecret(email: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('LOWER(u.email) = :email', { email: email.trim().toLowerCase() })
      .getOne();
  }

  findByIdWithSecrets(id: string) {
    return this.repo
      .createQueryBuilder('u')
      .addSelect(['u.passwordHash', 'u.refreshTokenHash'])
      .where('u.id = :id', { id })
      .getOne();
  }

  findActiveById(id: string) {
    return this.repo.findOne({ where: { id, isActive: true }, relations: { customRoles: true } });
  }

  findWithEmployee(id: string) {
    return this.repo.findOne({
      where: { id },
      relations: { employee: { designation: true, department: true, location: true }, customRoles: true },
    });
  }

  findByEmployeeId(employeeId: string) {
    return this.repo.findOne({ where: { employeeId } });
  }

  async createAccount(input: {
    email: string;
    password: string;
    roles: Role[];
    employeeId?: string | null;
    mustChangePassword?: boolean;
  }) {
    const email = input.email.trim().toLowerCase();
    const workspaceId = requireTenant().workspace.id;
    const exists = await this.repo.exists({ where: { email } });
    if (exists) throw new BadRequestException('A user with this email already exists');
    // One email = one workspace: the sign-in page finds the workspace from the email.
    await this.directory.assertAvailable(email, workspaceId);
    const user = this.repo.create({
      email,
      passwordHash: await this.hashPassword(input.password),
      roles: input.roles.length ? input.roles : [Role.EMPLOYEE],
      employeeId: input.employeeId ?? null,
      mustChangePassword: input.mustChangePassword ?? false,
    });
    const saved = await this.repo.save(user);
    await this.directory.register(email, workspaceId);
    return saved;
  }

  /** The root account's hidden user in this workspace, created on first support visit. */
  async ensureSupportUser(email: string) {
    const normalized = email.trim().toLowerCase();
    const existing = await this.repo.findOne({ where: { email: normalized } });
    if (existing) {
      if (!existing.isPlatformSupport) throw new BadRequestException('A workspace user already uses the root email');
      if (!existing.isActive || !existing.roles.includes(Role.SUPER_ADMIN)) {
        await this.repo.update(existing.id, { isActive: true, roles: [Role.SUPER_ADMIN] });
      }
      return (await this.repo.findOne({ where: { id: existing.id } }))!;
    }
    return this.repo.save(
      this.repo.create({
        email: normalized,
        passwordHash: await this.hashPassword(randomBytes(24).toString('base64url')),
        roles: [Role.SUPER_ADMIN],
        isPlatformSupport: true,
      }),
    );
  }

  async list(query: UserQueryDto) {
    const qb = this.repo
      .createQueryBuilder('u')
      .leftJoinAndSelect('u.employee', 'e')
      .leftJoinAndSelect('e.designation', 'd')
      .leftJoinAndSelect('e.department', 'dept')
      .leftJoinAndSelect('u.customRoles', 'cr')
      .where('u.isPlatformSupport = :support', { support: false })
      .orderBy('u.email', 'ASC')
      .skip(skipOf(query))
      .take(query.limit);
    if (query.search) {
      const s = `%${query.search.toLowerCase()}%`;
      qb.andWhere(
        '(LOWER(u.email) LIKE :s OR LOWER(e.firstName) LIKE :s OR LOWER(e.lastName) LIKE :s)',
        { s },
      );
    }
    if (query.role) qb.andWhere('u.roles LIKE :role', { role: `%${query.role}%` });
    if (query.customRoleId) {
      qb.innerJoin('u.customRoles', 'crf', 'crf.id = :crid', { crid: query.customRoleId });
    }
    const [data, total] = await qb.getManyAndCount();
    return paginated(data, total, query);
  }

  /**
   * Change a user's built-in and custom roles.
   * Guards against privilege escalation: only super admins can grant or remove Super Admin
   * or roles that carry permissions the actor does not hold, and the last super admin stays.
   */
  async updateAccess(id: string, input: { roles: Role[]; customRoleIds?: string[] }, actor: AuthUser) {
    const user = await this.repo.findOne({ where: { id, isPlatformSupport: false }, relations: { customRoles: true } });
    if (!user) throw new NotFoundException('User not found');
    const actorIsSuper = actor.roles.includes(Role.SUPER_ADMIN);
    const roles = input.roles.length ? [...new Set([...input.roles, Role.EMPLOYEE])] : [Role.EMPLOYEE];

    const touchesSuper = roles.includes(Role.SUPER_ADMIN) !== user.roles.includes(Role.SUPER_ADMIN);
    if (touchesSuper && !actorIsSuper) throw new ForbiddenException('Only a super admin can grant or remove Super Admin');

    let customRoles = user.customRoles;
    if (input.customRoleIds) {
      const ids = [...new Set(input.customRoleIds)];
      customRoles = ids.length ? await this.customRoles.find({ where: { id: In(ids) } }) : [];
      if (customRoles.length !== ids.length) throw new BadRequestException('Unknown custom role');
    }

    if (!actorIsSuper) {
      // A non-super admin may only hand out access they hold themselves.
      const before = effectiveAccess(user).permissions;
      const after = effectiveAccess({ roles, customRoles }).permissions;
      const added = after.filter((p) => !before.includes(p) && !actor.permissions.includes(p));
      if (added.length) throw new ForbiddenException(`You cannot grant permissions you do not have: ${added.join(', ')}`);
    }

    if (user.roles.includes(Role.SUPER_ADMIN) && !roles.includes(Role.SUPER_ADMIN)) await this.assertNotLastSuperAdmin(user.id);
    user.roles = roles;
    user.customRoles = customRoles;
    return this.repo.save(user);
  }

  async setActive(id: string, isActive: boolean, actor?: AuthUser) {
    const user = await this.getOrFail(id);
    if (!isActive && actor && actor.id === id) throw new BadRequestException('You cannot deactivate your own account');
    if (!isActive && user.roles.includes(Role.SUPER_ADMIN)) {
      if (actor && !actor.roles.includes(Role.SUPER_ADMIN)) throw new ForbiddenException('Only a super admin can deactivate a super admin');
      await this.assertNotLastSuperAdmin(user.id);
    }
    user.isActive = isActive;
    if (!isActive) user.refreshTokenHash = null;
    return this.repo.save(user);
  }

  private async assertNotLastSuperAdmin(userId: string) {
    const supers = await this.repo
      .createQueryBuilder('u')
      .select(['u.id', 'u.roles'])
      .where('u.isActive = :a AND u.isPlatformSupport = :s', { a: true, s: false })
      .andWhere('u.roles LIKE :r', { r: `%${Role.SUPER_ADMIN}%` })
      .getMany();
    if (!supers.some((u) => u.id !== userId && u.roles.includes(Role.SUPER_ADMIN))) {
      throw new BadRequestException('The workspace needs at least one active super admin');
    }
  }

  async deactivateByEmployee(employeeId: string) {
    await this.repo.update({ employeeId }, { isActive: false, refreshTokenHash: null });
  }

  /** Issue a one-time temporary password. The caller shows it to the admin once. */
  async resetPassword(id: string, actor?: AuthUser) {
    const user = await this.getOrFail(id);
    if (actor && user.roles.includes(Role.SUPER_ADMIN) && !actor.roles.includes(Role.SUPER_ADMIN)) {
      throw new ForbiddenException('Only a super admin can reset a super admin password');
    }
    const temporaryPassword = `Tmp-${randomBytes(6).toString('base64url')}`;
    user.passwordHash = await this.hashPassword(temporaryPassword);
    user.mustChangePassword = true;
    user.refreshTokenHash = null;
    await this.repo.save(user);
    return { temporaryPassword };
  }

  async changePassword(id: string, currentPassword: string, newPassword: string) {
    const user = await this.findByIdWithSecrets(id);
    if (!user) throw new NotFoundException('User not found');
    if (!(await this.verifyPassword(currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.repo.update(id, {
      passwordHash: await this.hashPassword(newPassword),
      mustChangePassword: false,
    });
  }

  setRefreshTokenHash(id: string, hash: string | null) {
    return this.repo.update(id, { refreshTokenHash: hash });
  }

  touchLogin(id: string) {
    return this.repo.update(id, { lastLoginAt: new Date() });
  }

  async userIdsForEmployees(employeeIds: string[]): Promise<string[]> {
    if (!employeeIds.length) return [];
    const users = await this.repo.find({
      where: { employeeId: In(employeeIds), isActive: true },
      select: { id: true },
    });
    return users.map((u) => u.id);
  }

  /** Active users holding a role directly or through a custom role that inherits it. */
  async userIdsForRole(role: Role): Promise<string[]> {
    const users = await this.repo.find({
      where: { isActive: true, isPlatformSupport: false },
      relations: { customRoles: true },
      select: { id: true, roles: true, customRoles: { id: true, isActive: true, inheritsRoles: true, permissions: true } },
    });
    return users.filter((u) => effectiveAccess(u).roles.includes(role)).map((u) => u.id);
  }

  private async getOrFail(id: string) {
    const user = await this.repo.findOne({ where: { id, isPlatformSupport: false } });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }
}
