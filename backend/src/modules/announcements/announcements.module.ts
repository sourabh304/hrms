import { Module } from '@nestjs/common';
import { TenantOrmModule } from '../../tenancy/tenant-orm.module.js';
import { Employee } from '../employees/entities/employee.entity.js';
import { AnnouncementsController } from './announcements.controller.js';
import { Announcement } from './entities/announcement.entity.js';

@Module({
  imports: [TenantOrmModule.forFeature([Announcement, Employee])],
  controllers: [AnnouncementsController],
})
export class AnnouncementsModule {}
