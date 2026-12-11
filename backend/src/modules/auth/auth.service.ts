import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import { createHash, randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import { effectiveAccess } from '../../common/auth/roles.js';
import { requireTenant } from '../../tenancy/tenant-context.js';
import { Employee } from '../employees/entities/employee.entity.js';
import { User } from '../users/entities/user.entity.js';
import { UsersService } from '../users/users.service.js';
import type { WorkspaceTokenPayload } from './auth.constants.js';

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** Workspace sign-in. Every method runs inside the workspace's tenant context. */
@Injectable()
export class AuthService {
  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectRepository(Employee) private readonly employees: Repository<Employee>,
  ) {}

  async login(email: string, password: string) {
    const user = await this.users.findByEmailWithSecret(email);
    const valid =
      user && user.isActive && !user.isPlatformSupport && (await this.users.verifyPassword(password, user.passwordHash));
    if (!user || !valid) throw new UnauthorizedException('Invalid email or password');

    const tokens = await this.issueTokens(user);
    await this.users.touchLogin(user.id);
    return { tokens, profile: await this.profile(user.id) };
  }

  /** Session for the platform root account inside this workspace (support access). */
  async supportSession(rootEmail: string) {
    const user = await this.users.ensureSupportUser(rootEmail);
    const tokens = await this.issueTokens(user);
    await this.users.touchLogin(user.id);
    return tokens;
  }

  /**
   * Rotate refresh tokens. A refresh token that doesn't match the stored hash
   * indicates reuse of a stolen/old token, so the session is revoked entirely.
   */
  async refresh(refreshToken: string | undefined) {
    if (!refreshToken) throw new UnauthorizedException('Missing refresh token');
    let payload: WorkspaceTokenPayload;
    try {
      payload = await this.jwt.verifyAsync(refreshToken, {
        secret: this.config.get<string>('jwt.refreshSecret'),
      });
    } catch {
      throw new UnauthorizedException('Session expired');
    }
    if (payload.typ !== 'ws' || payload.ws !== requireTenant().workspace.id) throw new UnauthorizedException('Session expired');
    const user = await this.users.findByIdWithSecrets(payload.sub);
    if (!user || !user.isActive) throw new UnauthorizedException('Session expired');
    if (!user.refreshTokenHash || user.refreshTokenHash !== sha256(refreshToken)) {
      await this.users.setRefreshTokenHash(user.id, null);
      throw new UnauthorizedException('Session revoked');
    }
    return this.issueTokens(user);
  }

  async logout(refreshToken: string | undefined) {
    if (!refreshToken) return;
    const payload = this.jwt.decode(refreshToken) as Partial<WorkspaceTokenPayload> | null;
    if (payload?.sub && payload.ws === requireTenant().workspace.id) await this.users.setRefreshTokenHash(payload.sub, null);
  }

  async profile(userId: string) {
    const user = await this.users.findWithEmployee(userId);
    if (!user) throw new UnauthorizedException();
    const { workspace } = requireTenant();
    const directReports = user.employeeId
      ? await this.employees.count({ where: { managerId: user.employeeId } })
      : 0;
    const access = effectiveAccess(user);
    return {
      id: user.id,
      email: user.email,
      roles: access.roles,
      baseRoles: user.roles,
      customRoles: (user.customRoles ?? []).filter((r) => r.isActive).map((r) => ({ id: r.id, name: r.name, color: r.color })),
      permissions: access.permissions,
      mustChangePassword: user.mustChangePassword,
      lastLoginAt: user.lastLoginAt,
      isManager: directReports > 0,
      directReports,
      employee: user.employee,
      isPlatformSupport: user.isPlatformSupport,
      workspace: { id: workspace.id, name: workspace.name, slug: workspace.slug, status: workspace.status },
    };
  }

  private async issueTokens(user: User): Promise<TokenPair> {
    const ws = requireTenant().workspace.id;
    const imp = user.isPlatformSupport || undefined;
    const accessToken = await this.jwt.signAsync(
      { sub: user.id, ws, typ: 'ws', imp } satisfies WorkspaceTokenPayload,
      {
        secret: this.config.get<string>('jwt.accessSecret'),
        expiresIn: this.config.get('jwt.accessTtl') as JwtSignOptions['expiresIn'],
      },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: user.id, ws, typ: 'ws', imp, jti: randomUUID() } satisfies WorkspaceTokenPayload,
      {
        secret: this.config.get<string>('jwt.refreshSecret'),
        expiresIn: this.config.get('jwt.refreshTtl') as JwtSignOptions['expiresIn'],
      },
    );
    await this.users.setRefreshTokenHash(user.id, sha256(refreshToken));
    return { accessToken, refreshToken };
  }
}
