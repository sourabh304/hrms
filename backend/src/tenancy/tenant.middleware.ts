import { Injectable, NestMiddleware } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { NextFunction, Request, Response } from 'express';
import {
  ACCESS_COOKIE,
  REFRESH_COOKIE,
  WORKSPACE_HEADER,
  type WorkspaceTokenPayload,
} from '../modules/auth/auth.constants.js';
import { WorkspaceStatus, type Workspace } from '../modules/platform/entities/workspace.entity.js';
import { TenantConnections } from './tenant-connections.service.js';
import { runInTenant } from './tenant-context.js';

const SLUG = /^[a-z0-9][a-z0-9-]{1,59}$/;

/**
 * Works out which workspace a request belongs to and runs the rest of the request
 * inside it. Signed-in requests use the `ws` claim of their token; public pages
 * (the careers site) name the workspace in the X-Workspace header.
 * Platform (root) routes run without a workspace.
 */
@Injectable()
export class TenantMiddleware implements NestMiddleware {
  constructor(
    private readonly connections: TenantConnections,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  use(req: Request, res: Response, next: NextFunction) {
    this.resolve(req)
      .then(async (result) => {
        if (!result) return next();
        if ('error' in result) {
          res.status(result.status).json({ statusCode: result.status, message: result.error });
          return;
        }
        const store = await this.connections.storeFor(result.workspace);
        runInTenant(store, () => next());
      })
      .catch(next);
  }

  private async resolve(
    req: Request,
  ): Promise<{ workspace: Workspace } | { error: string; status: number } | null> {
    const path = req.originalUrl.split('?')[0];
    if (/^\/api\/v\d+\/(platform|health)(\/|$)/.test(path)) return null;

    const header = req.headers[WORKSPACE_HEADER];
    const slug = typeof header === 'string' ? header.trim().toLowerCase() : '';
    if (slug) {
      if (!SLUG.test(slug)) return { error: 'Workspace not found', status: 404 };
      const workspace = await this.connections.findWorkspace({ slug });
      if (!workspace || workspace.status !== WorkspaceStatus.ACTIVE) return { error: 'Workspace not found', status: 404 };
      return { workspace };
    }

    const payload = this.readToken(req);
    if (!payload) return null;
    const workspace = await this.connections.findWorkspace({ id: payload.ws });
    if (!workspace) return { error: 'This workspace no longer exists', status: 401 };
    if (workspace.status !== WorkspaceStatus.ACTIVE && !payload.imp) {
      return { error: 'This workspace is suspended. Contact your administrator.', status: 401 };
    }
    return { workspace };
  }

  private readToken(req: Request): WorkspaceTokenPayload | null {
    const isRefresh = /\/auth\/(refresh|logout)$/.test(req.originalUrl.split('?')[0]);
    const bearer = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    const token: string | undefined = isRefresh
      ? (req.cookies?.[REFRESH_COOKIE] ?? req.body?.refreshToken)
      : (req.cookies?.[ACCESS_COOKIE] ?? bearer);
    if (!token) return null;
    try {
      // Expiry is checked later by the auth guard; here we only need a genuine `ws` claim.
      const payload = this.jwt.verify<WorkspaceTokenPayload>(token, {
        secret: this.config.get<string>(isRefresh ? 'jwt.refreshSecret' : 'jwt.accessSecret'),
        ignoreExpiration: true,
      });
      return payload.typ === 'ws' && typeof payload.ws === 'string' ? payload : null;
    } catch {
      return null;
    }
  }
}
