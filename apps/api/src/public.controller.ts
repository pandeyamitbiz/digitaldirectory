import {
  Body,
  Controller,
  Get,
  Headers,
  HttpCode,
  Inject,
  Param,
  Post,
  Query,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Response } from 'express';
import { z } from 'zod';
import { ConsentService, NOTICE } from './account/consent.service.js';
import type { UserContext } from './account/user-context.js';
import {
  CurrentUser,
  OptionalUserGuard,
  UserGuard,
  Viewer,
} from './account/user.guard.js';
import { type Locale, ReqLocale } from './common/locale.js';
import {
  paging,
  queryBoolean,
  queryText,
  uuid,
  uuidPipe,
  ZodPipe,
} from './common/validation.js';
import { CONFIG, type AppEnv } from './config.js';
import { DirectoryService } from './discovery/directory.service.js';
import { locationRef } from './discovery/entity-view.js';
import { OfficialChannelService } from './discovery/official-channel.service.js';
import { ResponsibilityService } from './discovery/responsibility.service.js';
import { EmergencyService } from './emergency/emergency.service.js';
import {
  CategoryKind,
  EntityType,
  LocationType,
} from './generated/prisma/enums.js';
import { PrismaService } from './prisma/prisma.service.js';
import { SearchService } from './search/search.service.js';

const listQuery = z.object({
  q: queryText.optional(),
  categoryId: uuid.optional(),
  skillId: uuid.optional(),
  locationId: uuid.optional(),
  verifiedOnly: queryBoolean.optional(),
  openNow: queryBoolean.optional(),
  ...paging,
});
const searchQuery = listQuery.extend({ type: z.enum(EntityType).optional() });
const responsibilityQuery = listQuery.pick({
  q: true,
  categoryId: true,
  locationId: true,
  cursor: true,
  limit: true,
});
const pagesQuery = z.object({ cursor: paging.cursor });
const placeQuery = z.object({ locationId: uuid.optional() });
const locationsQuery = z.object({
  parentId: uuid.optional(),
  type: z.enum(LocationType).optional(),
  q: queryText.optional(),
});
const feedbackBody = z.object({
  clickedPosition: z.number().int().min(0).max(1000).optional(),
  helpful: z.boolean().optional(),
});
const checkBody = z.object({ value: z.string().trim().min(3).max(200) });

type ListQuery = z.infer<typeof listQuery>;

/** Tighter than the general limit, because each call costs more or could be used for guessing. */
const SEARCH_LIMIT = { default: { limit: 60, ttl: 60_000 } };
const CHECK_LIMIT = { default: { limit: 15, ttl: 60_000 } };

/** Reading the directory. Guests may use every route except the search for professionals. */
@Controller()
export class PublicController {
  constructor(
    private readonly directory: DirectoryService,
    private readonly searches: SearchService,
    private readonly responsibilities: ResponsibilityService,
    private readonly emergencies: EmergencyService,
    private readonly officialChannels: OfficialChannelService,
    private readonly consents: ConsentService,
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  @Get('directory/search')
  @UseGuards(OptionalUserGuard)
  @Throttle(SEARCH_LIMIT)
  search(
    @Query(new ZodPipe(searchQuery))
    { type, ...query }: z.infer<typeof searchQuery>,
    @ReqLocale() locale: Locale,
    @Viewer() viewer: UserContext | undefined,
  ) {
    return this.searches.search(
      { ...query, types: type ? [type] : undefined },
      locale,
      viewer,
    );
  }

  @Post('directory/search/:searchId/feedback')
  @HttpCode(204)
  async feedback(
    @Param('searchId', uuidPipe) searchId: string,
    @Body(new ZodPipe(feedbackBody)) body: z.infer<typeof feedbackBody>,
  ) {
    await this.searches.feedback(searchId, body);
  }

  @Get('directory/entities/:id')
  @UseGuards(OptionalUserGuard)
  entity(
    @Param('id', uuidPipe) id: string,
    @ReqLocale() locale: Locale,
    @Viewer() viewer: UserContext | undefined,
  ) {
    return this.directory.entity(id, locale, viewer);
  }

  @Get('professionals')
  @UseGuards(UserGuard)
  @Throttle(SEARCH_LIMIT)
  professionals(
    @Query(new ZodPipe(listQuery)) query: ListQuery,
    @ReqLocale() locale: Locale,
    @CurrentUser() viewer: UserContext,
  ) {
    return this.searches.search(
      { ...query, types: ['PROFILE'], professional: true },
      locale,
      viewer,
    );
  }

  @Get('skills')
  async skills(
    @Query(new ZodPipe(z.object({ q: queryText.optional() })))
    { q }: { q?: string },
  ) {
    return { items: await this.directory.skills(q) };
  }

  @Get('directory/public-pages')
  publicPages(
    @Query(new ZodPipe(pagesQuery)) { cursor }: z.infer<typeof pagesQuery>,
  ) {
    return this.directory.publicPages(cursor);
  }

  @Get('businesses')
  @Throttle(SEARCH_LIMIT)
  businesses(
    @Query(new ZodPipe(listQuery)) query: ListQuery,
    @ReqLocale() locale: Locale,
  ) {
    return this.searches.search({ ...query, types: ['ORGANIZATION'] }, locale);
  }

  @Get('authorities')
  @Throttle(SEARCH_LIMIT)
  authorities(
    @Query(new ZodPipe(listQuery)) query: ListQuery,
    @ReqLocale() locale: Locale,
  ) {
    return this.searches.search(
      { ...query, types: ['DEPARTMENT', 'DESIGNATION'] },
      locale,
    );
  }

  @Get('categories')
  async categories(
    @Query(new ZodPipe(z.object({ kind: z.enum(CategoryKind).optional() })))
    { kind }: { kind?: CategoryKind },
  ) {
    return { items: await this.directory.categories(kind) };
  }

  @Get('locations')
  async locations(
    @Query(new ZodPipe(locationsQuery)) query: z.infer<typeof locationsQuery>,
  ) {
    return { items: await this.directory.locations(query) };
  }

  @Get('responsibilities/search')
  @Throttle(SEARCH_LIMIT)
  searchResponsibilities(
    @Query(new ZodPipe(responsibilityQuery))
    query: z.infer<typeof responsibilityQuery>,
    @ReqLocale() locale: Locale,
  ) {
    return this.responsibilities.search(query, locale);
  }

  @Get('responsibilities/:id')
  responsibility(
    @Param('id', uuidPipe) id: string,
    @ReqLocale() locale: Locale,
  ) {
    return this.responsibilities.byId(id, locale);
  }

  @Get('emergency')
  async emergency(
    @Query(new ZodPipe(placeQuery)) { locationId }: z.infer<typeof placeQuery>,
  ) {
    return { items: await this.emergencies.list(locationId) };
  }

  @Get('emergency/offline-bundle')
  async offlineBundle(
    @Query(new ZodPipe(placeQuery)) { locationId }: z.infer<typeof placeQuery>,
    @Headers('if-none-match') known: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const bundle = await this.emergencies.offlineBundle(locationId);
    const etag = `"${bundle.version}"`;
    response.setHeader('ETag', etag);
    response.setHeader('Cache-Control', 'no-cache');
    if (known === etag) {
      response.status(304);
      return;
    }
    return bundle;
  }

  @Post('official-channels/check')
  @HttpCode(200)
  @Throttle(CHECK_LIMIT)
  checkOfficialChannel(
    @Body(new ZodPipe(checkBody)) { value }: z.infer<typeof checkBody>,
    @ReqLocale() locale: Locale,
  ) {
    return this.officialChannels.check(value, locale);
  }

  @Get('app-config')
  async appConfig() {
    const [districts, sampleSources, notice] = await Promise.all([
      this.prisma.location.findMany({
        where: { type: 'DISTRICT', isEnabled: true },
        orderBy: { name: 'asc' },
      }),
      this.prisma.dataSource.count({
        where: { kind: 'SAMPLE', isActive: true },
      }),
      this.consents.policy(NOTICE, 'en'),
    ]);
    return {
      minimumVersion: this.config.MINIMUM_APP_VERSION,
      enabledDistricts: districts.map(locationRef),
      // The app shows a warning on every screen while sample listings are loaded.
      features: {
        // Nobody can join before there is a notice to read and a way to send codes.
        accounts: this.config.SMS_PROVIDER !== 'none' && notice !== null,
        sampleData: sampleSources > 0,
      },
      grievanceContact: this.config.GRIEVANCE_CONTACT,
      webUrl: this.config.PUBLIC_WEB_URL.replace(/\/$/, '') || undefined,
    };
  }
}
