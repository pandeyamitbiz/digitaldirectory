import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import { z } from 'zod';
import { Problem } from '../common/problem.js';
import type { RequestWithId } from '../common/request-log.js';
import {
  paging,
  queryBoolean,
  queryText,
  uuid,
  uuidPipe,
  ZodPipe,
} from '../common/validation.js';
import {
  EntityStatus,
  EntityType,
  ReviewStatus,
} from '../generated/prisma/enums.js';
import { AdminAuthService } from './admin-auth.service.js';
import type { AdminContext } from './admin-context.js';
import { AdminListingService } from './admin-listing.service.js';
import {
  AdminGuard,
  bearerToken,
  CurrentAdmin,
  Permit,
  SignedIn,
} from './admin.guard.js';
import {
  DataSourceService,
  permissionInput,
  sourceChange,
  sourceInput,
} from './data-source.service.js';
import { ImportService } from './import.service.js';
import {
  businessInput,
  emergencyInput,
  listingInput,
  officerInput,
  responsibilityInput,
} from './listing-input.js';
import { AdminResponsibilityService } from './admin-responsibility.service.js';
import { OverviewService } from './overview.service.js';

const MAX_IMPORT_BYTES = 15 * 1024 * 1024;

const password = z.string().min(12, 'Use at least 12 characters').max(200);
const loginInput = z.strictObject({
  email: z.string().trim().max(200),
  password: z.string().max(200),
});
const setupInput = z.strictObject({
  setupCode: z.string().trim().max(200),
  password,
});
const codeInput = z.strictObject({
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Enter the 6 digits'),
});

const reason = z.string().trim().min(3, 'Say why in a few words').max(500);
const version = z.number().int().min(0);
const checkInput = z.strictObject({ version, reason });
const decisionInput = z.strictObject({
  decision: z.enum(['PUBLISH', 'SUSPEND', 'REMOVE', 'RETURN']),
  version,
  reason,
});
const importDecision = z.strictObject({
  decision: z.enum(['APPLY', 'REJECT']),
  reason,
});
const rowDecision = importDecision.extend({ categoryId: uuid.optional() });

const listingQuery = z.object({
  type: z.enum(EntityType).exclude(['PROFILE']).optional(),
  status: z.enum(EntityStatus).optional(),
  locationId: uuid.optional(),
  dueForReview: queryBoolean.optional(),
  q: queryText.optional(),
  ...paging,
});
const dutyQuery = z.object({
  departmentId: uuid.optional(),
  status: z.enum(EntityStatus).optional(),
  dueForReview: queryBoolean.optional(),
  q: queryText.optional(),
  ...paging,
});
const auditQuery = z.object({
  action: z.string().max(100).optional(),
  actorId: uuid.optional(),
  objectId: uuid.optional(),
  ...paging,
});
const importQuery = z.object({
  locationId: uuid.optional(),
  fileName: z.string().max(200).optional(),
});
const rowQuery = z.object({
  status: z.enum(ReviewStatus).optional(),
  needsReview: queryBoolean.optional(),
  ...paging,
});
const pageQuery = z.object(paging);

/** Passwords and codes. The account lock counts failures; this limit slows a scan over many accounts. */
@Controller('admin/auth')
@Throttle({ default: { limit: 30, ttl: 60_000 } })
export class AdminAuthController {
  constructor(private readonly auth: AdminAuthService) {}

  @Post('login')
  @HttpCode(200)
  login(@Body(new ZodPipe(loginInput)) body: z.infer<typeof loginInput>) {
    return this.auth.login(body.email, body.password);
  }

  @Post('setup')
  @HttpCode(200)
  setup(@Body(new ZodPipe(setupInput)) body: z.infer<typeof setupInput>) {
    return this.auth.setup(body.setupCode, body.password);
  }

  @Post('mfa')
  @HttpCode(200)
  confirm(
    @Req() request: RequestWithId,
    @Body(new ZodPipe(codeInput)) body: z.infer<typeof codeInput>,
  ) {
    return this.auth.confirmCode(bearerToken(request), body.code, request.id);
  }

  @Post('logout')
  @HttpCode(204)
  @UseGuards(AdminGuard)
  @SignedIn()
  async logout(@CurrentAdmin() admin: AdminContext) {
    await this.auth.logout(admin);
  }
}

@Controller('admin')
@UseGuards(AdminGuard)
export class AdminController {
  constructor(
    private readonly overview: OverviewService,
    private readonly listings: AdminListingService,
    private readonly duties: AdminResponsibilityService,
    private readonly sources: DataSourceService,
    private readonly imports: ImportService,
  ) {}

  @Get('me')
  @SignedIn()
  me(@CurrentAdmin() admin: AdminContext) {
    return this.overview.me(admin);
  }

  @Get('dashboard')
  @Permit('dashboard.view')
  dashboard(@CurrentAdmin() admin: AdminContext) {
    return this.overview.dashboard(admin);
  }

  @Get('audit-logs')
  @Permit('audit.view')
  auditLog(
    @CurrentAdmin() admin: AdminContext,
    @Query(new ZodPipe(auditQuery))
    { cursor, limit, ...filter }: z.infer<typeof auditQuery>,
  ) {
    return this.overview.auditLog(admin, filter, cursor, limit);
  }

  @Get('entities')
  @Permit('listing.view')
  list(
    @CurrentAdmin() admin: AdminContext,
    @Query(new ZodPipe(listingQuery)) query: z.infer<typeof listingQuery>,
  ) {
    return this.listings.list(admin, query);
  }

  @Post('entities')
  @Permit('listing.edit')
  create(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(listingInput)) body: z.infer<typeof listingInput>,
  ) {
    return this.listings.create(admin, body);
  }

  @Get('entities/:id')
  @Permit('listing.view')
  get(@CurrentAdmin() admin: AdminContext, @Param('id', uuidPipe) id: string) {
    return this.listings.get(admin, id);
  }

  @Patch('entities/:id')
  @Permit('listing.edit')
  update(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Headers('if-match') match: string | undefined,
    @Body(new ZodPipe(listingInput)) body: z.infer<typeof listingInput>,
  ) {
    return this.listings.update(admin, id, matchedVersion(match), body);
  }

  @Post('entities/:id/reconfirm')
  @HttpCode(200)
  @Permit('listing.edit', 'listing.publish')
  check(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(checkInput)) body: z.infer<typeof checkInput>,
  ) {
    return this.listings.check(admin, id, body.version, body.reason);
  }

  @Post('entities/:id/decision')
  @HttpCode(200)
  @Permit('listing.publish')
  decide(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(decisionInput)) body: z.infer<typeof decisionInput>,
  ) {
    return this.listings.decide(
      admin,
      id,
      body.version,
      body.decision,
      body.reason,
      'listing.publish',
    );
  }

  @Put('entities/:id/business')
  @Permit('listing.edit')
  setBusiness(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Headers('if-match') match: string | undefined,
    @Body(new ZodPipe(businessInput)) body: z.infer<typeof businessInput>,
  ) {
    return this.listings.setBusiness(admin, id, matchedVersion(match), body);
  }

  @Put('emergency')
  @Permit('emergency.edit')
  setEmergency(
    @CurrentAdmin() admin: AdminContext,
    @Headers('if-match') match: string | undefined,
    @Body(new ZodPipe(emergencyInput)) body: z.infer<typeof emergencyInput>,
  ) {
    return this.listings.setEmergencyDetails(
      admin,
      matchedVersion(match),
      body,
    );
  }

  @Post('emergency/:id/decision')
  @HttpCode(200)
  @Permit('emergency.approve')
  decideEmergency(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(decisionInput)) body: z.infer<typeof decisionInput>,
  ) {
    return this.listings.decide(
      admin,
      id,
      body.version,
      body.decision,
      body.reason,
      'emergency.approve',
    );
  }

  @Post('designations/:id/assignments')
  @HttpCode(200)
  @Permit('listing.edit')
  assignOfficer(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Headers('if-match') match: string | undefined,
    @Body(new ZodPipe(officerInput)) body: z.infer<typeof officerInput>,
  ) {
    return this.listings.assignOfficer(admin, id, matchedVersion(match), body);
  }

  @Get('responsibilities')
  @Permit('listing.view')
  listDuties(
    @CurrentAdmin() admin: AdminContext,
    @Query(new ZodPipe(dutyQuery)) query: z.infer<typeof dutyQuery>,
  ) {
    return this.duties.list(admin, query);
  }

  @Post('responsibilities')
  @Permit('listing.edit')
  createDuty(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(responsibilityInput))
    body: z.infer<typeof responsibilityInput>,
  ) {
    return this.duties.create(admin, body);
  }

  @Get('responsibilities/:id')
  @Permit('listing.view')
  getDuty(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.duties.get(admin, id);
  }

  @Patch('responsibilities/:id')
  @Permit('listing.edit')
  updateDuty(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Headers('if-match') match: string | undefined,
    @Body(new ZodPipe(responsibilityInput))
    body: z.infer<typeof responsibilityInput>,
  ) {
    return this.duties.update(admin, id, matchedVersion(match), body);
  }

  @Post('responsibilities/:id/reconfirm')
  @HttpCode(200)
  @Permit('listing.edit', 'listing.publish')
  checkDuty(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(checkInput)) body: z.infer<typeof checkInput>,
  ) {
    return this.duties.check(admin, id, body.version, body.reason);
  }

  @Post('responsibilities/:id/decision')
  @HttpCode(200)
  @Permit('listing.publish')
  decideDuty(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(decisionInput)) body: z.infer<typeof decisionInput>,
  ) {
    return this.duties.decide(
      admin,
      id,
      body.version,
      body.decision,
      body.reason,
    );
  }

  @Get('data-sources')
  @Permit('listing.view')
  listSources() {
    return this.sources.list();
  }

  @Post('data-sources')
  @Permit('data.import')
  createSource(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(sourceInput)) body: z.infer<typeof sourceInput>,
  ) {
    return this.sources.create(admin, body);
  }

  @Patch('data-sources/:id')
  @Permit('data.import')
  updateSource(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(sourceChange)) body: z.infer<typeof sourceChange>,
  ) {
    return this.sources.update(admin, id, body);
  }

  @Delete('data-sources/:id')
  @HttpCode(204)
  @Permit('data.import')
  async deleteSource(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    await this.sources.remove(admin, id);
  }

  @Post('data-sources/:id/permission')
  @HttpCode(200)
  @Permit('data.import')
  setPermission(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(permissionInput)) body: z.infer<typeof permissionInput>,
  ) {
    return this.sources.setPermission(admin, id, body);
  }

  @Get('imports')
  @Permit('data.import')
  listImports(@Query(new ZodPipe(pageQuery)) query: z.infer<typeof pageQuery>) {
    return this.imports.list(query.cursor, query.limit);
  }

  /**
   * The file is the request body, in its own content type. The normal JSON
   * parser skips it, so nothing large is read before the caller is known.
   */
  @Post('imports')
  @Permit('data.import')
  async upload(
    @CurrentAdmin() admin: AdminContext,
    @Req() request: Request,
    @Query(new ZodPipe(importQuery)) query: z.infer<typeof importQuery>,
  ) {
    if (!request.is('application/vnd.digitaldirectory.import+json')) {
      throw new Problem(
        415,
        'UNSUPPORTED_TYPE',
        'Send the import file as application/vnd.digitaldirectory.import+json',
      );
    }
    return this.imports.upload(
      admin,
      await readBody(request),
      query.locationId,
      query.fileName,
    );
  }

  @Get('imports/:id')
  @Permit('data.import')
  getImport(@Param('id', uuidPipe) id: string) {
    return this.imports.get(id);
  }

  @Get('imports/:id/rows')
  @Permit('data.import')
  importRows(
    @Param('id', uuidPipe) id: string,
    @Query(new ZodPipe(rowQuery))
    { cursor, limit, ...filter }: z.infer<typeof rowQuery>,
  ) {
    return this.imports.rows(id, filter, cursor, limit);
  }

  @Post('imports/:id/decision')
  @HttpCode(200)
  @Permit('data.import')
  decideImport(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(importDecision)) body: z.infer<typeof importDecision>,
  ) {
    return this.imports.decide(admin, id, body.decision, body.reason);
  }

  @Post('imports/:id/rows/:rowId/decision')
  @HttpCode(200)
  @Permit('data.import')
  decideRow(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Param('rowId', uuidPipe) rowId: string,
    @Body(new ZodPipe(rowDecision)) body: z.infer<typeof rowDecision>,
  ) {
    return this.imports.decideRow(admin, id, rowId, body);
  }
}

function matchedVersion(header: string | undefined): number {
  const match = /^(?:W\/)?"?(\d{1,9})"?$/.exec(header ?? '');
  if (!match)
    throw new Problem(
      400,
      'VALIDATION_FAILED',
      'Send the version you loaded in If-Match',
      [{ path: 'If-Match', message: 'Missing or not a version' }],
    );
  return Number(match[1]);
}

async function readBody(request: Request): Promise<Buffer> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of request as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_IMPORT_BYTES)
      throw new Problem(413, 'FILE_TOO_LARGE', 'The file is larger than 15 MB');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
