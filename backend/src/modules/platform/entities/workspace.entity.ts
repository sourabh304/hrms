import { Column, Entity, Index } from 'typeorm';
import { AppBaseEntity } from '../../../common/entities/base.entity.js';

export enum WorkspaceStatus {
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export enum WorkspacePlan {
  STARTER = 'STARTER',
  GROWTH = 'GROWTH',
  ENTERPRISE = 'ENTERPRISE',
}

/** One organization (tenant). Its HR data lives in its own schema / database file. */
@Entity('workspaces')
export class Workspace extends AppBaseEntity {
  @Column({ type: 'varchar', length: 160 })
  name: string;

  /** URL-safe identifier, used for the public careers site. */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 60 })
  slug: string;

  /** Postgres schema name, or SQLite file name, holding this workspace's tables. */
  @Index({ unique: true })
  @Column({ type: 'varchar', length: 63 })
  dbKey: string;

  @Column({ type: 'simple-enum', enum: WorkspaceStatus, default: WorkspaceStatus.ACTIVE })
  status: WorkspaceStatus;

  @Column({ type: 'simple-enum', enum: WorkspacePlan, default: WorkspacePlan.GROWTH })
  plan: WorkspacePlan;

  /** Maximum active employees; null = unlimited. */
  @Column({ type: 'int', nullable: true })
  seatLimit: number | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  industry: string | null;

  @Column({ type: 'varchar', length: 80, nullable: true })
  country: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  contactName: string | null;

  @Column({ type: 'varchar', length: 160, nullable: true })
  contactEmail: string | null;

  @Column({ type: 'text', nullable: true })
  notes: string | null;

  @Column({ type: Date, nullable: true })
  suspendedAt: Date | null;

  @Column({ type: Date, nullable: true })
  lastActivityAt: Date | null;
}
