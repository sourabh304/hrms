import { Column, Entity, Index } from 'typeorm';
import { Permission, Role } from '../../../common/auth/roles.js';
import { AppBaseEntity } from '../../../common/entities/base.entity.js';

/**
 * A role defined by the workspace's super admin. It can inherit built-in roles
 * (so the holder also receives that role's approvals and notifications) and
 * add individual permissions on top.
 */
@Entity('custom_roles')
export class CustomRole extends AppBaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 80 })
  name: string;

  @Column({ type: 'varchar', length: 300, nullable: true })
  description: string | null;

  @Column({ type: 'varchar', length: 9, default: '#6366f1' })
  color: string;

  @Column({ type: 'simple-array' })
  inheritsRoles: Role[];

  @Column({ type: 'simple-array' })
  permissions: Permission[];

  @Column({ type: 'boolean', default: true })
  isActive: boolean;
}
