import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { RootAdmin } from '../modules/platform/entities/root-admin.entity.js';
import { WorkspaceMember } from '../modules/platform/entities/workspace-member.entity.js';

const norm = (email: string) => email.trim().toLowerCase();

/** Maps each login email to the one workspace it belongs to. */
@Injectable()
export class WorkspaceDirectory {
  constructor(
    @InjectRepository(WorkspaceMember) private readonly members: Repository<WorkspaceMember>,
    @InjectRepository(RootAdmin) private readonly roots: Repository<RootAdmin>,
  ) {}

  async assertAvailable(email: string, workspaceId: string) {
    const e = norm(email);
    if (await this.roots.exists({ where: { email: e } })) {
      throw new BadRequestException('This email is reserved for the platform administrator');
    }
    const member = await this.members.findOne({ where: { email: e } });
    if (member && member.workspaceId !== workspaceId) {
      throw new BadRequestException('This email already has an account in another workspace');
    }
  }

  async register(email: string, workspaceId: string) {
    const e = norm(email);
    const existing = await this.members.findOne({ where: { email: e } });
    if (existing) {
      if (existing.workspaceId !== workspaceId) {
        throw new BadRequestException('This email already has an account in another workspace');
      }
      return existing;
    }
    return this.members.save(this.members.create({ email: e, workspaceId }));
  }

  async workspaceIdFor(email: string): Promise<string | null> {
    const member = await this.members.findOne({ where: { email: norm(email) } });
    return member?.workspaceId ?? null;
  }

  countByWorkspace(workspaceId: string) {
    return this.members.count({ where: { workspaceId } });
  }

  removeWorkspace(workspaceId: string) {
    return this.members.delete({ workspaceId });
  }
}
