import { Column, Entity, Index, JoinColumn, ManyToOne } from 'typeorm';
import type { Relation } from 'typeorm';
import { AppBaseEntity } from '../../../common/entities/base.entity.js';
import { Workspace } from './workspace.entity.js';

/**
 * Sign-in directory: which workspace a login email belongs to.
 * An email can belong to one workspace only.
 */
@Entity('workspace_members')
export class WorkspaceMember extends AppBaseEntity {
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 160 })
  email: string;

  @Index()
  @Column({ type: 'uuid' })
  workspaceId: string;

  @ManyToOne(() => Workspace, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'workspaceId' })
  workspace: Relation<Workspace>;
}
