import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AdminAuthService } from './admin/admin-auth.service.js';
import { AdminListingService } from './admin/admin-listing.service.js';
import {
  AdminAuthController,
  AdminController,
} from './admin/admin.controller.js';
import { AdminResponsibilityService } from './admin/admin-responsibility.service.js';
import { DataSourceService } from './admin/data-source.service.js';
import { ImportService } from './admin/import.service.js';
import { OverviewService } from './admin/overview.service.js';
import { CursorService } from './common/cursor.js';
import { ProblemFilter } from './common/problem.filter.js';
import { ClientThrottlerGuard } from './common/client-throttler.guard.js';
import { CONFIG, loadConfig, type AppEnv } from './config.js';
import { DirectoryService } from './discovery/directory.service.js';
import { OfficialChannelService } from './discovery/official-channel.service.js';
import { ResponsibilityService } from './discovery/responsibility.service.js';
import { EmergencyService } from './emergency/emergency.service.js';
import { HealthController } from './health.controller.js';
import { PrismaService } from './prisma/prisma.service.js';
import { PublicController } from './public.controller.js';
import { SearchService } from './search/search.service.js';
import { TaxonomyService } from './search/taxonomy.service.js';

@Module({
  providers: [{ provide: CONFIG, useFactory: () => loadConfig() }],
  exports: [CONFIG],
})
class ConfigModule {}

@Module({
  imports: [
    ConfigModule,
    // Counts are kept per process. Move them to Redis before running more than one API instance.
    ThrottlerModule.forRootAsync({
      imports: [ConfigModule],
      inject: [CONFIG],
      useFactory: (config: AppEnv) => [
        { limit: config.RATE_LIMIT_PER_MINUTE, ttl: 60_000 },
      ],
    }),
  ],
  controllers: [
    PublicController,
    AdminAuthController,
    AdminController,
    HealthController,
  ],
  providers: [
    PrismaService,
    CursorService,
    TaxonomyService,
    DirectoryService,
    SearchService,
    ResponsibilityService,
    EmergencyService,
    OfficialChannelService,
    AdminAuthService,
    AdminListingService,
    AdminResponsibilityService,
    DataSourceService,
    ImportService,
    OverviewService,
    { provide: APP_GUARD, useClass: ClientThrottlerGuard },
    { provide: APP_FILTER, useClass: ProblemFilter },
  ],
})
export class AppModule {}
