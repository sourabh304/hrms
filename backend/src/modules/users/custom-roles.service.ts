import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Permission, Role } from '../../common/auth/roles.js';
import { CustomRoleDto } from './dto/user.dto.js';
import { CustomRole } from './entities/custom-role.entity.js';
import { User } from './entities/user.entity.js';

@Injectable()
export class CustomRolesService {
  constructor(
    @InjectRepository(CustomRole) private readonly repo: Repository<CustomRole>,
    @InjectRepository(User) private readonly users: Repository<User>,
  ) {}

  /** All custom roles with how many active users hold each. */
  async list() {
    const roles = await this.repo.find({ order: { name: 'ASC' } });
    const counts = await this.users
      .createQueryBuilder('u')
      .innerJoin('u.customRoles', 'cr')
      .select('cr.id', 'id')
      .addSelect('COUNT(u.id)', 'count')
      .where('u.isPlatformSupport = :s', { s: false })
      .groupBy('cr.id')
      .getRawMany<{ id: string; count: string | number }>();
    const byId = new Map(counts.map((c) => [c.id, Number(c.count)]));
    return roles.map((r) => ({ ...r, userCount: byId.get(r.id) ?? 0 }));
  }

  async create(dto: CustomRoleDto) {
    await this.assertUniqueName(dto.name);
    return this.repo.save(this.repo.create(this.clean(dto)));
  }

  async update(id: string, dto: Partial<CustomRoleDto>) {
    const role = await this.getOrFail(id);
    if (dto.name && dto.name.trim().toLowerCase() !== role.name.toLowerCase()) await this.assertUniqueName(dto.name, id);
    Object.assign(role, this.clean({ ...role, ...dto } as CustomRoleDto));
    return this.repo.save(role);
  }

  async remove(id: string) {
    const role = await this.getOrFail(id);
    await this.repo.remove(role);
  }

  private clean(dto: CustomRoleDto) {
    const inheritsRoles = [...new Set(dto.inheritsRoles ?? [])].filter((r) => r !== Role.EMPLOYEE);
    const permissions = [...new Set(dto.permissions ?? [])] as Permission[];
    if (!inheritsRoles.length && !permissions.length) {
      throw new BadRequestException('Pick at least one built-in role or permission for this role');
    }
    return {
      name: dto.name.trim(),
      description: dto.description?.trim() || null,
      color: dto.color ?? '#6366f1',
      inheritsRoles,
      permissions,
      isActive: dto.isActive ?? true,
    };
  }

  private async assertUniqueName(name: string, exceptId?: string) {
    const existing = await this.repo
      .createQueryBuilder('r')
      .where('LOWER(r.name) = :n', { n: name.trim().toLowerCase() })
      .getOne();
    if (existing && existing.id !== exceptId) throw new BadRequestException('A role with this name already exists');
  }

  private async getOrFail(id: string) {
    const role = await this.repo.findOne({ where: { id } });
    if (!role) throw new NotFoundException('Role not found');
    return role;
  }
}
