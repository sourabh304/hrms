import { Body, Controller, Get, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '../../common/guards/rate-limit.guard.js';
import type { CookieOptions, Request, Response } from 'express';
import { Repository } from 'typeorm';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser, Public } from '../../common/decorators/index.js';
import { TenantConnections } from '../../tenancy/tenant-connections.service.js';
import { WorkspaceDirectory } from '../../tenancy/workspace-directory.service.js';
import { Workspace, WorkspaceStatus } from '../platform/entities/workspace.entity.js';
import { AuditService } from '../audit/audit.service.js';
import { RootAuthService } from '../platform/root-auth.service.js';
import { UsersService } from '../users/users.service.js';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  ROOT_ACCESS_COOKIE,
  ROOT_REFRESH_COOKIE,
  ttlToMs,
} from './auth.constants.js';
import { AuthService, TokenPair } from './auth.service.js';
import { ChangePasswordDto, LoginDto } from './dto/auth.dto.js';

/** Cookie helpers shared by workspace and root sessions. */
export function sessionCookies(config: ConfigService) {
  const options = (maxAge: number): CookieOptions => ({
    httpOnly: true,
    sameSite: 'lax',
    secure: config.get<boolean>('cookies.secure'),
    path: '/',
    maxAge,
  });
  const access = ttlToMs(config.get<string>('jwt.accessTtl')!);
  const refresh = ttlToMs(config.get<string>('jwt.refreshTtl')!);
  return {
    setWorkspace(res: Response, tokens: TokenPair) {
      res.cookie(ACCESS_COOKIE, tokens.accessToken, options(access));
      res.cookie(REFRESH_COOKIE, tokens.refreshToken, options(refresh));
    },
    clearWorkspace(res: Response) {
      res.clearCookie(ACCESS_COOKIE, { path: '/' });
      res.clearCookie(REFRESH_COOKIE, { path: '/' });
    },
    setRoot(res: Response, tokens: TokenPair) {
      res.cookie(ROOT_ACCESS_COOKIE, tokens.accessToken, options(access));
      res.cookie(ROOT_REFRESH_COOKIE, tokens.refreshToken, options(refresh));
    },
    clearRoot(res: Response) {
      res.clearCookie(ROOT_ACCESS_COOKIE, { path: '/' });
      res.clearCookie(ROOT_REFRESH_COOKIE, { path: '/' });
    },
  };
}

@ApiTags('Authentication')
@Controller('auth')
export class AuthController {
  private readonly cookies: ReturnType<typeof sessionCookies>;

  constructor(
    private readonly auth: AuthService,
    private readonly users: UsersService,
    private readonly rootAuth: RootAuthService,
    private readonly directory: WorkspaceDirectory,
    private readonly connections: TenantConnections,
    private readonly audit: AuditService,
    @InjectRepository(Workspace) private readonly workspaces: Repository<Workspace>,
    config: ConfigService,
  ) {
    this.cookies = sessionCookies(config);
  }

  /**
   * One sign-in page for everyone: the root account goes to the platform console,
   * everyone else into the workspace their email belongs to.
   */
  @Public()
  @Throttle({ limit: 10, ttl: 60_000 })
  @Post('login')
  @HttpCode(200)
  async login(@Body() dto: LoginDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    if (await this.rootAuth.setupAvailable(dto.email)) {
      return { kind: 'root-setup' as const, email: this.rootAuth.configuredRootEmail() };
    }
    const root = await this.rootAuth.login(dto.email, dto.password, req.ip ?? null);
    if (root) {
      this.cookies.setRoot(res, root.tokens);
      this.cookies.clearWorkspace(res);
      return { kind: 'root' as const, root: root.profile };
    }

    const workspaceId = await this.directory.workspaceIdFor(dto.email);
    const workspace = workspaceId ? await this.connections.findWorkspace({ id: workspaceId }) : null;
    if (!workspace) throw new UnauthorizedException('Invalid email or password');
    if (workspace.status !== WorkspaceStatus.ACTIVE) {
      throw new UnauthorizedException('This workspace is suspended. Contact your administrator.');
    }
    const { tokens, profile } = await this.connections.run(workspace, async () => {
      const result = await this.auth.login(dto.email, dto.password);
      await this.audit.record({
        userId: result.profile.id,
        userEmail: result.profile.email,
        action: 'LOGIN',
        resource: 'auth',
        method: 'POST',
        path: req.originalUrl.slice(0, 300),
        statusCode: 200,
        ip: (req.ip ?? '').slice(0, 60) || null,
        userAgent: (req.headers['user-agent'] ?? '').slice(0, 300) || null,
      });
      return result;
    });
    await this.workspaces.update(workspace.id, { lastActivityAt: new Date() });
    this.cookies.setWorkspace(res, tokens);
    return { kind: 'workspace' as const, user: profile, accessToken: tokens.accessToken };
  }

  @Public()
  @Post('refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken;
    try {
      const tokens = await this.auth.refresh(token);
      this.cookies.setWorkspace(res, tokens);
      return { accessToken: tokens.accessToken };
    } catch (err) {
      this.cookies.clearWorkspace(res);
      throw err;
    }
  }

  @Public()
  @Post('logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = req.cookies?.[REFRESH_COOKIE];
    // Without a workspace context the token is unreadable or already invalid: just clear cookies.
    if (token) await this.auth.logout(token).catch(() => undefined);
    this.cookies.clearWorkspace(res);
  }

  @Get('me')
  me(@CurrentUser() user: AuthUser) {
    return this.auth.profile(user.id);
  }

  @Post('change-password')
  @HttpCode(204)
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    await this.users.changePassword(user.id, dto.currentPassword, dto.newPassword);
  }
}
