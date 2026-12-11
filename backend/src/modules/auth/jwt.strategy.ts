import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import type { Request } from 'express';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { effectiveAccess } from '../../common/auth/roles.js';
import { currentTenant } from '../../tenancy/tenant-context.js';
import { UsersService } from '../users/users.service.js';
import { ACCESS_COOKIE, type WorkspaceTokenPayload } from './auth.constants.js';

const fromCookie = (req: Request): string | null => req?.cookies?.[ACCESS_COOKIE] ?? null;

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    private readonly users: UsersService,
  ) {
    super({
      // Browser clients use the httpOnly cookie; API clients may send a Bearer token.
      jwtFromRequest: ExtractJwt.fromExtractors([
        fromCookie,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      secretOrKey: config.get<string>('jwt.accessSecret')!,
      ignoreExpiration: false,
    });
  }

  /** Re-load the user on every request so deactivation and role changes apply immediately. */
  async validate(payload: WorkspaceTokenPayload): Promise<AuthUser> {
    // The token must belong to the workspace this request runs in.
    const tenant = currentTenant();
    if (payload.typ !== 'ws' || !tenant || tenant.workspace.id !== payload.ws) {
      throw new UnauthorizedException('Session is not valid for this workspace');
    }
    const user = await this.users.findActiveById(payload.sub);
    if (!user) throw new UnauthorizedException('Account is inactive or no longer exists');
    const access = effectiveAccess(user);
    return {
      id: user.id,
      email: user.email,
      roles: access.roles,
      permissions: access.permissions,
      employeeId: user.employeeId,
      workspaceId: tenant.workspace.id,
      isPlatformSupport: user.isPlatformSupport,
    };
  }
}
