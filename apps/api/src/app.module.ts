import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerModule } from '@nestjs/throttler';
import { AccessController } from './admin/access.controller.js';
import { AccessService } from './admin/access.service.js';
import { AdminAuthService } from './admin/admin-auth.service.js';
import { AdminListingService } from './admin/admin-listing.service.js';
import {
  AdminAuthController,
  AdminController,
} from './admin/admin.controller.js';
import { AdminResponsibilityService } from './admin/admin-responsibility.service.js';
import { AdminTaxonomyService } from './admin/admin-taxonomy.service.js';
import { CatalogController } from './admin/catalog.controller.js';
import { ContentService } from './admin/content.service.js';
import { DataSourceService } from './admin/data-source.service.js';
import { ImportService } from './admin/import.service.js';
import { GrowthService } from './admin/growth.service.js';
import { ModerationService } from './admin/moderation.service.js';
import { OverviewService } from './admin/overview.service.js';
import { PeopleController } from './admin/people.controller.js';
import { PeopleService } from './admin/people.service.js';
import { PrivacyService } from './admin/privacy.service.js';
import { VerificationService } from './admin/verification.service.js';
import { AccountAuthService } from './account/account-auth.service.js';
import {
  AccountController,
  SignInController,
} from './account/account.controller.js';
import { AccountService } from './account/account.service.js';
import { ConsentService } from './account/consent.service.js';
import { SignInCodeService } from './account/sign-in-code.service.js';
import { BusinessChangeService } from './admin/business-change.service.js';
import { BadgeService } from './business/badge.service.js';
import { BusinessController } from './business/business.controller.js';
import { BusinessService } from './business/business.service.js';
import { EnquiryService } from './business/enquiry.service.js';
import { TeamService } from './business/team.service.js';
import { ConversationReader } from './contact/conversation-access.js';
import { ConnectionService } from './contact/connection.service.js';
import { ContactController } from './contact/contact.controller.js';
import { NotificationService } from './contact/notification.service.js';
import { RequestService } from './contact/request.service.js';
import { SafetyService } from './contact/safety.service.js';
import { PeopleViewService } from './people/people.service.js';
import { ProfileController } from './people/profile.controller.js';
import { ProfileService } from './people/profile.service.js';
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
    SignInController,
    AccountController,
    ProfileController,
    ContactController,
    BusinessController,
    AdminAuthController,
    AdminController,
    AccessController,
    CatalogController,
    PeopleController,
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
    SignInCodeService,
    AccountAuthService,
    AccountService,
    ConsentService,
    PeopleViewService,
    ProfileService,
    RequestService,
    ConnectionService,
    SafetyService,
    NotificationService,
    ConversationReader,
    BusinessService,
    TeamService,
    EnquiryService,
    BadgeService,
    BusinessChangeService,
    AdminAuthService,
    AdminListingService,
    AdminResponsibilityService,
    DataSourceService,
    ImportService,
    OverviewService,
    AccessService,
    AdminTaxonomyService,
    ContentService,
    GrowthService,
    ModerationService,
    PeopleService,
    PrivacyService,
    VerificationService,
    { provide: APP_GUARD, useClass: ClientThrottlerGuard },
    { provide: APP_FILTER, useClass: ProblemFilter },
  ],
})
export class AppModule {}
