import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import {
  paging,
  queryBoolean,
  queryText,
  uuid,
  uuidPipe,
  ZodPipe,
} from '../common/validation.js';
import {
  CategoryKind,
  EntityStatus,
  LocationType,
  SubscriptionStatus,
} from '../generated/prisma/enums.js';
import type { AdminContext } from './admin-context.js';
import {
  AdminTaxonomyService,
  categoryInput,
  locationInput,
  skillInput,
} from './admin-taxonomy.service.js';
import { AdminGuard, CurrentAdmin, Permit } from './admin.guard.js';
import {
  ContentService,
  localeQuery,
  pageInput,
  policyInput,
  slugParam,
  templateInput,
} from './content.service.js';
import {
  communityInput,
  GrowthService,
  memberInput,
  planChange,
  planInput,
} from './growth.service.js';

const locationQuery = z.object({
  q: queryText.optional(),
  type: z.enum(LocationType).optional(),
  parentId: uuid.optional(),
  isEnabled: queryBoolean.optional(),
  ...paging,
});
const kindQuery = z.object({ kind: z.enum(CategoryKind).optional() });
const skillQuery = z.object({
  q: queryText.optional(),
  categoryId: uuid.optional(),
  isActive: queryBoolean.optional(),
  ...paging,
});
const mergeInput = z.strictObject({ intoId: uuid });
const pageQuery = z.object(paging);
const communityQuery = z.object({
  q: queryText.optional(),
  status: z.enum(EntityStatus).optional(),
  ...paging,
});
const subscriptionQuery = z.object({
  status: z.enum(SubscriptionStatus).optional(),
  ...paging,
});
const periodQuery = z.object({
  from: z.iso.date().optional(),
  to: z.iso.date().optional(),
});

/** Places, categories, skills, texts, communities, plans and figures. */
@Controller('admin')
@UseGuards(AdminGuard)
export class CatalogController {
  constructor(
    private readonly taxonomy: AdminTaxonomyService,
    private readonly content: ContentService,
    private readonly growth: GrowthService,
  ) {}

  @Get('locations')
  @Permit('taxonomy.edit')
  locations(
    @Query(new ZodPipe(locationQuery))
    { cursor, limit, ...filter }: z.infer<typeof locationQuery>,
  ) {
    return this.taxonomy.locations(filter, { cursor, limit });
  }

  @Get('locations/:id')
  @Permit('taxonomy.edit')
  location(@Param('id', uuidPipe) id: string) {
    return this.taxonomy.location(id);
  }

  @Post('locations')
  @Permit('taxonomy.edit')
  createLocation(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(locationInput)) body: z.infer<typeof locationInput>,
  ) {
    return this.taxonomy.createLocation(admin, body);
  }

  @Patch('locations/:id')
  @Permit('taxonomy.edit')
  updateLocation(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(locationInput)) body: z.infer<typeof locationInput>,
  ) {
    return this.taxonomy.updateLocation(admin, id, body);
  }

  @Delete('locations/:id')
  @HttpCode(204)
  @Permit('taxonomy.edit')
  async deleteLocation(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    await this.taxonomy.deleteLocation(admin, id);
  }

  @Get('categories')
  @Permit('taxonomy.edit')
  categories(
    @Query(new ZodPipe(kindQuery))
    { kind }: z.infer<typeof kindQuery>,
  ) {
    return this.taxonomy.categories(kind);
  }

  @Post('categories')
  @Permit('taxonomy.edit')
  createCategory(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(categoryInput)) body: z.infer<typeof categoryInput>,
  ) {
    return this.taxonomy.createCategory(admin, body);
  }

  @Patch('categories/:id')
  @Permit('taxonomy.edit')
  updateCategory(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(categoryInput)) body: z.infer<typeof categoryInput>,
  ) {
    return this.taxonomy.updateCategory(admin, id, body);
  }

  @Delete('categories/:id')
  @HttpCode(204)
  @Permit('taxonomy.edit')
  async deleteCategory(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    await this.taxonomy.deleteCategory(admin, id);
  }

  @Get('skills')
  @Permit('taxonomy.edit')
  skills(
    @Query(new ZodPipe(skillQuery))
    { cursor, limit, ...filter }: z.infer<typeof skillQuery>,
  ) {
    return this.taxonomy.skills(filter, { cursor, limit });
  }

  @Get('skills/:id')
  @Permit('taxonomy.edit')
  skill(@Param('id', uuidPipe) id: string) {
    return this.taxonomy.skill(id);
  }

  @Post('skills')
  @Permit('taxonomy.edit')
  createSkill(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(skillInput)) body: z.infer<typeof skillInput>,
  ) {
    return this.taxonomy.createSkill(admin, body);
  }

  @Patch('skills/:id')
  @Permit('taxonomy.edit')
  updateSkill(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(skillInput)) body: z.infer<typeof skillInput>,
  ) {
    return this.taxonomy.updateSkill(admin, id, body);
  }

  @Delete('skills/:id')
  @HttpCode(204)
  @Permit('taxonomy.edit')
  async deleteSkill(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    await this.taxonomy.deleteSkill(admin, id);
  }

  @Post('skills/:id/merge')
  @HttpCode(200)
  @Permit('taxonomy.edit')
  mergeSkill(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(mergeInput)) body: z.infer<typeof mergeInput>,
  ) {
    return this.taxonomy.mergeSkill(admin, id, body.intoId);
  }

  @Get('content')
  @Permit('content.edit')
  pages(
    @Query(new ZodPipe(pageQuery))
    page: z.infer<typeof pageQuery>,
  ) {
    return this.content.pages(page);
  }

  @Put('content/:slug')
  @Permit('content.edit')
  savePage(
    @CurrentAdmin() admin: AdminContext,
    @Param('slug', new ZodPipe(slugParam)) slug: string,
    @Body(new ZodPipe(pageInput)) body: z.infer<typeof pageInput>,
  ) {
    return this.content.savePage(admin, slug, body);
  }

  @Delete('content/:slug')
  @HttpCode(204)
  @Permit('content.edit')
  async deletePage(
    @CurrentAdmin() admin: AdminContext,
    @Param('slug', new ZodPipe(slugParam)) slug: string,
    @Query(new ZodPipe(localeQuery))
    { locale }: z.infer<typeof localeQuery>,
  ) {
    await this.content.deletePage(admin, slug, locale);
  }

  @Get('policies')
  @Permit('content.edit')
  policies() {
    return this.content.policies();
  }

  @Post('policies')
  @Permit('content.edit')
  addPolicy(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(policyInput)) body: z.infer<typeof policyInput>,
  ) {
    return this.content.addPolicy(admin, body);
  }

  @Delete('policies/:id')
  @HttpCode(204)
  @Permit('content.edit')
  async deletePolicy(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    await this.content.deletePolicy(admin, id);
  }

  @Get('notification-templates')
  @Permit('notification.manage')
  templates() {
    return this.content.templates();
  }

  @Put('notification-templates')
  @Permit('notification.manage')
  saveTemplate(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(templateInput)) body: z.infer<typeof templateInput>,
  ) {
    return this.content.saveTemplate(admin, body);
  }

  @Delete('notification-templates/:id')
  @HttpCode(204)
  @Permit('notification.manage')
  async deleteTemplate(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    await this.content.deleteTemplate(admin, id);
  }

  @Get('communities')
  @Permit('community.manage')
  communities(
    @Query(new ZodPipe(communityQuery))
    { cursor, limit, ...filter }: z.infer<typeof communityQuery>,
  ) {
    return this.growth.communities(filter, { cursor, limit });
  }

  @Get('communities/:id')
  @Permit('community.manage')
  community(@Param('id', uuidPipe) id: string) {
    return this.growth.community(id);
  }

  @Post('communities')
  @Permit('community.manage')
  createCommunity(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(communityInput)) body: z.infer<typeof communityInput>,
  ) {
    return this.growth.createCommunity(admin, body);
  }

  @Patch('communities/:id')
  @Permit('community.manage')
  updateCommunity(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(communityInput)) body: z.infer<typeof communityInput>,
  ) {
    return this.growth.updateCommunity(admin, id, body);
  }

  @Patch('communities/:id/members/:memberId')
  @Permit('community.manage')
  updateMember(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Param('memberId', uuidPipe) memberId: string,
    @Body(new ZodPipe(memberInput)) body: z.infer<typeof memberInput>,
  ) {
    return this.growth.updateMember(admin, id, memberId, body);
  }

  @Get('plans')
  @Permit('billing.view')
  plans() {
    return this.growth.plans();
  }

  @Post('plans')
  @Permit('billing.edit')
  createPlan(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(planInput)) body: z.infer<typeof planInput>,
  ) {
    return this.growth.createPlan(admin, body);
  }

  @Patch('plans/:id')
  @Permit('billing.edit')
  updatePlan(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(planChange)) body: z.infer<typeof planChange>,
  ) {
    return this.growth.updatePlan(admin, id, body);
  }

  @Delete('plans/:id')
  @HttpCode(204)
  @Permit('billing.edit')
  async deletePlan(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    await this.growth.deletePlan(admin, id);
  }

  @Get('subscriptions')
  @Permit('billing.view')
  subscriptions(
    @Query(new ZodPipe(subscriptionQuery))
    { cursor, limit, ...filter }: z.infer<typeof subscriptionQuery>,
  ) {
    return this.growth.subscriptions(filter, { cursor, limit });
  }

  @Get('analytics')
  @Permit('analytics.view')
  analytics(
    @Query(new ZodPipe(periodQuery))
    period: z.infer<typeof periodQuery>,
  ) {
    return this.growth.analytics(period);
  }
}
