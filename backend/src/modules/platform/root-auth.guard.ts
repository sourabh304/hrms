import { applyDecorators, CanActivate, ExecutionContext, Injectable, UnauthorizedException, UseGuards } from '@nestjs/common';
import { createParamDecorator } from '@nestjs/common';
import type { Request } from 'express';
import { Public } from '../../common/decorators/index.js';
import { ROOT_ACCESS_COOKIE } from '../auth/auth.constants.js';
import { RootAuthService, type RootPrincipal } from './root-auth.service.js';

@Injectable()
export class RootAuthGuard implements CanActivate {
  constructor(private readonly rootAuth: RootAuthService) {}

  async canActivate(context: ExecutionContext) {
    const req = context.switchToHttp().getRequest<Request & { root?: RootPrincipal }>();
    const bearer = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
    const token: string | undefined = req.cookies?.[ROOT_ACCESS_COOKIE] ?? bearer;
    const root = token ? await this.rootAuth.verifyAccess(token) : null;
    if (!root) throw new UnauthorizedException('Platform session expired');
    req.root = root;
    return true;
  }
}

/** Platform route: skips the workspace auth guard and requires a root session instead. */
export const RootOnly = () => applyDecorators(Public(), UseGuards(RootAuthGuard));

export const CurrentRoot = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): RootPrincipal => ctx.switchToHttp().getRequest().root,
);
