import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { Repository } from 'typeorm';
import { AuthUser, hasPermission } from '../../common/auth/auth-user.js';
import { Permission } from '../../common/auth/roles.js';
import { Employee } from '../employees/entities/employee.entity.js';
import { requireTenant } from '../../tenancy/tenant-context.js';
import { FileVisibility, StoredFile } from './entities/stored-file.entity.js';

const ALLOWED = /^(application\/pdf|image\/(png|jpe?g|webp|gif)|text\/plain|application\/(msword|vnd\.openxmlformats-officedocument\.[a-z.]+))$/;

export interface UploadedFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

@Injectable()
export class FilesService {
  private readonly root: string;
  private readonly inDatabase: boolean;

  constructor(
    @InjectRepository(StoredFile) private readonly repo: Repository<StoredFile>,
    @InjectRepository(Employee) private readonly employees: Repository<Employee>,
    config: ConfigService,
  ) {
    this.root = resolve(config.get<string>('uploads.dir') ?? 'uploads');
    this.inDatabase = config.get<string>('uploads.storage') === 'database';
    if (!this.inDatabase) mkdirSync(this.root, { recursive: true });
  }

  isAllowedType(mime: string) {
    return ALLOWED.test(mime);
  }

  async store(file: UploadedFile, user: AuthUser, visibility = FileVisibility.PRIVATE, linkedEmployeeId?: string | null) {
    // Each workspace's files live in their own folder.
    const month = `${requireTenant().workspace.dbKey}/${new Date().toISOString().slice(0, 7)}`;
    const name = `${randomUUID()}${extname(file.originalname).toLowerCase().slice(0, 10)}`;
    if (!this.inDatabase) {
      const dir = join(this.root, month);
      mkdirSync(dir, { recursive: true });
      writeFileSync(join(dir, name), file.buffer);
    }
    const saved = await this.repo.save(
      this.repo.create({
        originalName: file.originalname.slice(0, 255),
        mimeType: file.mimetype,
        size: file.size,
        storagePath: `${month}/${name}`,
        content: this.inDatabase ? file.buffer : null,
        visibility,
        uploadedById: user.employeeId,
        linkedEmployeeId: linkedEmployeeId ?? user.employeeId,
      }),
    );
    const { storagePath, content, ...meta } = saved;
    return { ...meta, url: `/api/v1/files/${saved.id}` };
  }

  async link(fileId: string, patch: Partial<Pick<StoredFile, 'visibility' | 'linkedEmployeeId'>>) {
    await this.repo.update(fileId, patch);
  }

  /** Resolve the file's bytes (database) or absolute path (disk) after enforcing access rules. */
  async resolveForDownload(id: string, user: AuthUser) {
    const file = await this.repo.createQueryBuilder('f').addSelect('f.storagePath').addSelect('f.content').where('f.id = :id', { id }).getOne();
    if (!file) throw new NotFoundException('File not found');

    const me = user.employeeId;
    let allowed =
      file.visibility === FileVisibility.COMPANY ||
      file.uploadedById === me ||
      file.linkedEmployeeId === me ||
      hasPermission(user, Permission.DOCUMENT_MANAGE) ||
      hasPermission(user, Permission.EXPENSE_MANAGE);
    if (!allowed && me && file.linkedEmployeeId) {
      const owner = await this.employees.findOne({ where: { id: file.linkedEmployeeId }, select: { id: true, managerId: true } });
      allowed = owner?.managerId === me;
    }
    if (!allowed) throw new ForbiddenException('You do not have access to this file');

    if (file.content) return { file, content: file.content, absolute: null };

    const absolute = resolve(this.root, file.storagePath);
    if (!absolute.startsWith(this.root)) throw new ForbiddenException();
    return { file, content: null, absolute };
  }
}
