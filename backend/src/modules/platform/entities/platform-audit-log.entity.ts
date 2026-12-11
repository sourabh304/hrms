import { Column, Entity, Index } from 'typeorm';
import { AppBaseEntity } from '../../../common/entities/base.entity.js';

/** What the root account did across the platform. */
@Entity('platform_audit_logs')
export class PlatformAuditLog extends AppBaseEntity {
  @Column({ type: 'varchar', length: 160 })
  actorEmail: string;

  @Index()
  @Column({ type: 'varchar', length: 60 })
  action: string;

  @Index()
  @Column({ type: 'uuid', nullable: true })
  workspaceId: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  workspaceName: string | null;

  @Column({ type: 'simple-json', nullable: true })
  details: Record<string, unknown> | null;

  @Column({ type: 'varchar', length: 60, nullable: true })
  ip: string | null;
}
