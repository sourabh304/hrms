import { Module } from '@nestjs/common';
import { TenantOrmModule } from '../../tenancy/tenant-orm.module.js';
import { AssetsController } from './assets.controller.js';
import { AssetsService } from './assets.service.js';
import { AssetAssignment } from './entities/asset-assignment.entity.js';
import { Asset } from './entities/asset.entity.js';

@Module({
  imports: [TenantOrmModule.forFeature([Asset, AssetAssignment])],
  controllers: [AssetsController],
  providers: [AssetsService],
})
export class AssetsModule {}
