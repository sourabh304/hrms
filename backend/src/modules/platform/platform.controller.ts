import { Body, Controller, Delete, Get, HttpCode, Param, ParseUUIDPipe, Patch, Post, Query, Req, Res } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { sessionCookies } from '../auth/auth.controller.js';
import { ROOT_REFRESH_COOKIE } from '../auth/auth.constants.js';
import {
  AddWorkspaceAdminDto,
  CreateWorkspaceDto,
  DeleteWorkspaceDto,
  PlatformActivityQueryDto,
  RootChangePasswordDto,
  RootProfileDto,
  RootSetupDto,
  UpdateWorkspaceDto,
  WorkspaceStatusDto,
} from './dto/platform.dto.js';
import { PlatformService } from './platform.service.js';
import { CurrentRoot, RootOnly } from './root-auth.guard.js';
import { RootAuthService, type RootPrincipal } from './root-auth.service.js';
import { Public } from '../../common/decorators/index.js';

const ipOf = (req: Request) => req.ip ?? null;

@ApiTags('Platform (root)')
@Controller('platform')
export class PlatformController {
  private readonly cookies: ReturnType<typeof sessionCookies>;

  constructor(
    private readonly platform: PlatformService,
    private readonly rootAuth: RootAuthService,
    config: ConfigService,
  ) {
    this.cookies = sessionCookies(config);
  }

  // ── Root session ──

  /** First-run: choose the root password on the sign-in page (only until root has signed in once). */
  @Public()
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('auth/setup')
  @HttpCode(200)
  async setup(@Body() dto: RootSetupDto, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const result = await this.rootAuth.setup(dto.email, dto.password, dto.name, req.ip ?? null);
    this.cookies.setRoot(res, result.tokens);
    this.cookies.clearWorkspace(res);
    return { kind: 'root' as const, root: result.profile };
  }

  @Public()
  @Post('auth/refresh')
  @HttpCode(200)
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    try {
      this.cookies.setRoot(res, await this.rootAuth.refresh(req.cookies?.[ROOT_REFRESH_COOKIE]));
      return { ok: true };
    } catch (err) {
      this.cookies.clearRoot(res);
      throw err;
    }
  }

  @Public()
  @Post('auth/logout')
  @HttpCode(204)
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    await this.rootAuth.logout(req.cookies?.[ROOT_REFRESH_COOKIE]);
    this.cookies.clearRoot(res);
    this.cookies.clearWorkspace(res);
  }

  @RootOnly()
  @Get('auth/me')
  me(@CurrentRoot() root: RootPrincipal) {
    return this.rootAuth.profile(root.id);
  }

  @RootOnly()
  @Patch('auth/me')
  updateMe(@CurrentRoot() root: RootPrincipal, @Body() dto: RootProfileDto) {
    return this.rootAuth.updateName(root.id, dto.name);
  }

  @RootOnly()
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  @Post('auth/change-password')
  @HttpCode(204)
  async changePassword(@CurrentRoot() root: RootPrincipal, @Body() dto: RootChangePasswordDto) {
    await this.rootAuth.changePassword(root.id, dto.currentPassword, dto.newPassword);
  }

  // ── Dashboard ──

  @RootOnly()
  @Get('overview')
  overview() {
    return this.platform.overview();
  }

  @RootOnly()
  @Get('activity')
  activity(@Query() query: PlatformActivityQueryDto) {
    return this.platform.activityLog(query);
  }

  // ── Workspaces ──

  @RootOnly()
  @Get('workspaces')
  list() {
    return this.platform.list();
  }

  @RootOnly()
  @Get('workspaces/slug-available')
  slugAvailable(@Query('slug') slug: string) {
    return this.platform.slugAvailable(String(slug ?? ''));
  }

  @RootOnly()
  @Post('workspaces')
  create(@Body() dto: CreateWorkspaceDto, @CurrentRoot() root: RootPrincipal, @Req() req: Request) {
    return this.platform.create(dto, root, ipOf(req));
  }

  @RootOnly()
  @Get('workspaces/:id')
  detail(@Param('id', ParseUUIDPipe) id: string) {
    return this.platform.detail(id);
  }

  @RootOnly()
  @Patch('workspaces/:id')
  update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateWorkspaceDto, @CurrentRoot() root: RootPrincipal, @Req() req: Request) {
    return this.platform.update(id, dto, root, ipOf(req));
  }

  @RootOnly()
  @Patch('workspaces/:id/status')
  setStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: WorkspaceStatusDto, @CurrentRoot() root: RootPrincipal, @Req() req: Request) {
    return this.platform.setStatus(id, dto.status, root, ipOf(req));
  }

  @RootOnly()
  @Delete('workspaces/:id')
  @HttpCode(204)
  remove(@Param('id', ParseUUIDPipe) id: string, @Body() dto: DeleteWorkspaceDto, @CurrentRoot() root: RootPrincipal, @Req() req: Request) {
    return this.platform.remove(id, dto.confirmSlug, root, ipOf(req));
  }

  @RootOnly()
  @Post('workspaces/:id/admins')
  addAdmin(@Param('id', ParseUUIDPipe) id: string, @Body() dto: AddWorkspaceAdminDto, @CurrentRoot() root: RootPrincipal, @Req() req: Request) {
    return this.platform.addAdmin(id, dto, root, ipOf(req));
  }

  @RootOnly()
  @Post('workspaces/:id/admins/:userId/reset-password')
  resetAdmin(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @CurrentRoot() root: RootPrincipal,
    @Req() req: Request,
  ) {
    return this.platform.resetAdminPassword(id, userId, root, ipOf(req));
  }

  /** Open the workspace as its super admin (support access). Sets the workspace session cookies. */
  @RootOnly()
  @Post('workspaces/:id/enter')
  @HttpCode(200)
  async enter(@Param('id', ParseUUIDPipe) id: string, @CurrentRoot() root: RootPrincipal, @Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const { tokens, workspace } = await this.platform.enter(id, root, ipOf(req));
    this.cookies.setWorkspace(res, tokens);
    return { workspace };
  }
}
