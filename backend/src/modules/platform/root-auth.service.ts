import { BadRequestException, ConflictException, Injectable, Logger, OnApplicationBootstrap, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService, JwtSignOptions } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { Repository } from 'typeorm';
import type { RootTokenPayload } from '../auth/auth.constants.js';
import { WorkspaceMember } from './entities/workspace-member.entity.js';
import { PlatformAuditLog } from './entities/platform-audit-log.entity.js';
import { RootAdmin } from './entities/root-admin.entity.js';

const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
export const DEFAULT_ROOT_EMAIL = 'it.accounts@segueit.com';

export interface RootPrincipal {
  id: string;
  email: string;
  name: string;
}

/** Sign-in and sessions for the platform root account. */
@Injectable()
export class RootAuthService implements OnApplicationBootstrap {
  private readonly logger = new Logger(RootAuthService.name);

  constructor(
    @InjectRepository(RootAdmin) private readonly roots: Repository<RootAdmin>,
    @InjectRepository(WorkspaceMember) private readonly members: Repository<WorkspaceMember>,
    @InjectRepository(PlatformAuditLog) private readonly audit: Repository<PlatformAuditLog>,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /**
   * First start on a server without a shell (e.g. Vercel): create the root account from
   * ROOT_ADMIN_EMAIL / ROOT_ADMIN_PASSWORD if it does not exist yet. It must change the
   * password at first sign-in.
   */
  async onApplicationBootstrap() {
    const password = process.env.ROOT_ADMIN_PASSWORD;
    if (!password) return;
    try {
      const email = (process.env.ROOT_ADMIN_EMAIL ?? DEFAULT_ROOT_EMAIL).trim().toLowerCase();
      if (await this.roots.exists({ where: { email } })) return;
      await this.createRoot(email, password, true);
      this.logger.log(`Root account ${email} created from ROOT_ADMIN_PASSWORD`);
    } catch (err) {
      this.logger.warn(`Root account bootstrap skipped: ${(err as Error).message}`);
    }
  }

  async createRoot(email: string, password: string, mustChangePassword: boolean) {
    const e = email.trim().toLowerCase();
    if (await this.members.exists({ where: { email: e } })) {
      throw new BadRequestException(`${e} already belongs to a workspace`);
    }
    return this.roots.save(
      this.roots.create({ email: e, passwordHash: await bcrypt.hash(password, 10), mustChangePassword, name: 'Platform Admin' }),
    );
  }

  async setPassword(email: string, password: string, mustChangePassword: boolean) {
    await this.roots.update(
      { email: email.trim().toLowerCase() },
      { passwordHash: await bcrypt.hash(password, 10), mustChangePassword, refreshTokenHash: null, isActive: true },
    );
  }

  generatePassword() {
    return `Root-${randomBytes(9).toString('base64url')}`;
  }

  isRootEmail(email: string) {
    return this.roots.exists({ where: { email: email.trim().toLowerCase() } });
  }

  /** The configured root email (ROOT_ADMIN_EMAIL, default it.accounts@segueit.com). */
  configuredRootEmail() {
    return (process.env.ROOT_ADMIN_EMAIL ?? DEFAULT_ROOT_EMAIL).trim().toLowerCase();
  }

  /**
   * First-run setup is open while no root account has ever signed in. Then the first person
   * to sign in with the configured root email chooses its password on the sign-in page.
   */
  async setupAvailable(email: string) {
    if (email.trim().toLowerCase() !== this.configuredRootEmail()) return false;
    const signedIn = await this.roots.createQueryBuilder('r').where('r.lastLoginAt IS NOT NULL').getCount();
    return signedIn === 0;
  }

  /** Create (or claim) the root account with a password chosen in the UI, then sign in. */
  async setup(email: string, password: string, name: string | undefined, ip: string | null) {
    if (email.trim().toLowerCase() !== this.configuredRootEmail()) {
      throw new BadRequestException('First-time setup is only for the root account.');
    }
    if (!(await this.setupAvailable(email))) {
      throw new ConflictException('The root account is already set up. Sign in with its password.');
    }
    const e = this.configuredRootEmail();
    let root = await this.roots.findOne({ where: { email: e } });
    if (root) {
      await this.setPassword(e, password, false);
      if (name) await this.roots.update(root.id, { name });
    } else {
      root = await this.createRoot(e, password, false);
      if (name) await this.roots.update(root.id, { name });
    }
    root = await this.roots.findOneOrFail({ where: { email: e } });
    await this.roots.update(root.id, { lastLoginAt: new Date() });
    await this.log(root, 'ROOT_SETUP', null, null, ip);
    return { tokens: await this.issueTokens(root), profile: await this.profile(root.id) };
  }

  /** Returns null when the email is not a root account, so normal sign-in can continue. */
  async login(email: string, password: string, ip: string | null) {
    const root = await this.roots
      .createQueryBuilder('r')
      .addSelect('r.passwordHash')
      .where('LOWER(r.email) = :e', { e: email.trim().toLowerCase() })
      .getOne();
    if (!root) return null;
    if (!root.isActive || !(await bcrypt.compare(password, root.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    await this.roots.update(root.id, { lastLoginAt: new Date() });
    await this.log(root, 'ROOT_SIGN_IN', null, null, ip);
    return { tokens: await this.issueTokens(root), profile: await this.profile(root.id) };
  }

  async refresh(token: string | undefined) {
    if (!token) throw new UnauthorizedException('Missing refresh token');
    let payload: RootTokenPayload;
    try {
      payload = await this.jwt.verifyAsync<RootTokenPayload>(token, { secret: this.config.get<string>('jwt.refreshSecret') });
    } catch {
      throw new UnauthorizedException('Session expired');
    }
    if (payload.typ !== 'root') throw new UnauthorizedException('Session expired');
    const root = await this.roots
      .createQueryBuilder('r')
      .addSelect('r.refreshTokenHash')
      .where('r.id = :id', { id: payload.sub })
      .getOne();
    if (!root?.isActive) throw new UnauthorizedException('Session expired');
    if (root.refreshTokenHash !== sha256(token)) {
      await this.roots.update(root.id, { refreshTokenHash: null });
      throw new UnauthorizedException('Session revoked');
    }
    return this.issueTokens(root);
  }

  async logout(token: string | undefined) {
    if (!token) return;
    const payload = this.jwt.decode(token) as RootTokenPayload | null;
    if (payload?.typ === 'root' && payload.sub) await this.roots.update(payload.sub, { refreshTokenHash: null });
  }

  /** Validate a root access token; used by RootAuthGuard. */
  async verifyAccess(token: string): Promise<RootPrincipal | null> {
    try {
      const payload = await this.jwt.verifyAsync<RootTokenPayload>(token, { secret: this.config.get<string>('jwt.accessSecret') });
      if (payload.typ !== 'root') return null;
      const root = await this.roots.findOne({ where: { id: payload.sub, isActive: true } });
      return root ? { id: root.id, email: root.email, name: root.name } : null;
    } catch {
      return null;
    }
  }

  async profile(id: string) {
    const root = await this.roots.findOne({ where: { id } });
    if (!root) throw new UnauthorizedException();
    return { id: root.id, email: root.email, name: root.name, mustChangePassword: root.mustChangePassword, lastLoginAt: root.lastLoginAt };
  }

  async changePassword(id: string, current: string, next: string) {
    const root = await this.roots.createQueryBuilder('r').addSelect('r.passwordHash').where('r.id = :id', { id }).getOne();
    if (!root || !(await bcrypt.compare(current, root.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.roots.update(id, { passwordHash: await bcrypt.hash(next, 10), mustChangePassword: false });
    await this.log(root, 'ROOT_PASSWORD_CHANGED', null, null, null);
  }

  async updateName(id: string, name: string) {
    await this.roots.update(id, { name: name.trim() });
    return this.profile(id);
  }

  log(
    actor: Pick<RootAdmin, 'email'>,
    action: string,
    workspace: { id: string; name: string } | null,
    details: Record<string, unknown> | null,
    ip: string | null,
  ) {
    return this.audit
      .save(
        this.audit.create({
          actorEmail: actor.email,
          action,
          workspaceId: workspace?.id ?? null,
          workspaceName: workspace?.name ?? null,
          details,
          ip: ip?.slice(0, 60) ?? null,
        }),
      )
      .catch((err: Error) => this.logger.warn(err.message));
  }

  private async issueTokens(root: RootAdmin) {
    const accessToken = await this.jwt.signAsync(
      { sub: root.id, typ: 'root' } satisfies RootTokenPayload,
      {
        secret: this.config.get<string>('jwt.accessSecret'),
        expiresIn: this.config.get('jwt.accessTtl') as JwtSignOptions['expiresIn'],
      },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: root.id, typ: 'root', jti: randomUUID() } satisfies RootTokenPayload,
      {
        secret: this.config.get<string>('jwt.refreshSecret'),
        expiresIn: this.config.get('jwt.refreshTtl') as JwtSignOptions['expiresIn'],
      },
    );
    await this.roots.update(root.id, { refreshTokenHash: sha256(refreshToken) });
    return { accessToken, refreshToken };
  }
}
