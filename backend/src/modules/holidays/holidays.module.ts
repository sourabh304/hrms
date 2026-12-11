import { Module } from '@nestjs/common';
import { TenantOrmModule } from '../../tenancy/tenant-orm.module.js';
import { CompanySettings } from '../organization/entities/company-settings.entity.js';
import { CalendarService } from './calendar.service.js';
import { Holiday } from './entities/holiday.entity.js';
import { HolidaysController } from './holidays.controller.js';

@Module({
  imports: [TenantOrmModule.forFeature([Holiday, CompanySettings])],
  controllers: [HolidaysController],
  providers: [CalendarService],
  exports: [CalendarService],
})
export class HolidaysModule {}
