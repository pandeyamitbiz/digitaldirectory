import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { paging, queryText, uuidPipe, ZodPipe } from '../common/validation.js';
import {
  CaseSeverity,
  CaseStatus,
  ConsentPurpose,
  ConsentStatus,
  PrivacyRequestStatus,
  PrivacyRequestType,
  ReviewStatus,
  TrustTier,
  UserStatus,
  VerificationStatus,
  VerificationType,
} from '../generated/prisma/enums.js';
import type { AdminContext } from './admin-context.js';
import {
  BusinessChangeService,
  changeDecision,
} from './business-change.service.js';
import { AdminGuard, CurrentAdmin, Permit } from './admin.guard.js';
import {
  caseAction,
  caseInput,
  ModerationService,
} from './moderation.service.js';
import type { Paging } from './paging.js';
import {
  limitsInput,
  PeopleService,
  revealInput,
  trustChange,
  userAction,
} from './people.service.js';
import {
  privacyDecision,
  privacyInput,
  PrivacyService,
} from './privacy.service.js';
import {
  claimDecision,
  verificationDecision,
  verificationInput,
  VerificationService,
} from './verification.service.js';

const userQuery = z.object({
  q: queryText.optional(),
  status: z.enum(UserStatus).optional(),
  trustTier: z.enum(TrustTier).optional(),
  ...paging,
});
const riskQuery = z.object({
  trustTier: z.enum(TrustTier).optional(),
  ...paging,
});
const consentQuery = z.object({
  status: z.enum(ConsentStatus).optional(),
  purpose: z.enum(ConsentPurpose).optional(),
  ...paging,
});
const caseQuery = z.object({
  status: z.enum(CaseStatus).optional(),
  severity: z.enum(CaseSeverity).optional(),
  ...paging,
});
const verificationQuery = z.object({
  status: z.enum(VerificationStatus).optional(),
  type: z.enum(VerificationType).optional(),
  ...paging,
});
const claimQuery = z.object({
  status: z.enum(ReviewStatus).optional(),
  ...paging,
});
const privacyQuery = z.object({
  status: z.enum(PrivacyRequestStatus).optional(),
  type: z.enum(PrivacyRequestType).optional(),
  ...paging,
});

/** Accounts, and the cases about them. */
@Controller('admin')
@UseGuards(AdminGuard)
export class PeopleController {
  constructor(
    private readonly people: PeopleService,
    private readonly moderation: ModerationService,
    private readonly verifications: VerificationService,
    private readonly privacy: PrivacyService,
    private readonly changes: BusinessChangeService,
  ) {}

  @Get('users')
  @Permit('user.view')
  users(
    @Query(new ZodPipe(userQuery))
    { cursor, limit, ...filter }: z.infer<typeof userQuery>,
  ) {
    return this.people.users(filter, { cursor, limit });
  }

  @Get('users/:id')
  @Permit('user.view')
  user(@CurrentAdmin() admin: AdminContext, @Param('id', uuidPipe) id: string) {
    return this.people.user(admin, id);
  }

  @Post('users/:id/actions')
  @HttpCode(200)
  @Permit('user.restrict')
  actOnUser(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(userAction)) body: z.infer<typeof userAction>,
  ) {
    return this.people.act(admin, id, body);
  }

  @Post('users/:id/trust')
  @HttpCode(200)
  @Permit('fraud.configure')
  setTrust(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(trustChange)) body: z.infer<typeof trustChange>,
  ) {
    return this.people.setTrust(admin, id, body);
  }

  @Post('users/:id/reveal')
  @HttpCode(200)
  @Permit('pii.reveal')
  reveal(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(revealInput)) body: z.infer<typeof revealInput>,
  ) {
    return this.people.reveal(admin, id, body);
  }

  @Get('fraud/accounts')
  @Permit('fraud.view')
  riskAccounts(
    @Query(new ZodPipe(riskQuery))
    { cursor, limit, ...filter }: z.infer<typeof riskQuery>,
  ) {
    return this.people.riskAccounts(filter, { cursor, limit });
  }

  @Get('abuse-limits')
  @Permit('fraud.view')
  limits() {
    return this.people.limits();
  }

  @Put('abuse-limits')
  @Permit('fraud.configure')
  setLimits(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(limitsInput)) body: z.infer<typeof limitsInput>,
  ) {
    return this.people.setLimits(admin, body);
  }

  @Get('consents')
  @Permit('privacy.manage')
  consents(
    @Query(new ZodPipe(consentQuery))
    { cursor, limit, ...filter }: z.infer<typeof consentQuery>,
  ) {
    return this.people.consents(filter, { cursor, limit });
  }

  @Get('moderation/cases')
  @Permit('moderation.review')
  cases(
    @CurrentAdmin() admin: AdminContext,
    @Query(new ZodPipe(caseQuery))
    { cursor, limit, ...filter }: z.infer<typeof caseQuery>,
  ) {
    return this.moderation.list(admin, filter, { cursor, limit });
  }

  @Post('moderation/cases')
  @Permit('moderation.review')
  openCase(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(caseInput)) body: z.infer<typeof caseInput>,
  ) {
    return this.moderation.create(admin, body);
  }

  @Get('moderation/cases/:id')
  @Permit('moderation.review')
  getCase(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.moderation.get(admin, id);
  }

  @Post('moderation/cases/:id/actions')
  @HttpCode(200)
  @Permit('moderation.review')
  actOnCase(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(caseAction)) body: z.infer<typeof caseAction>,
  ) {
    return this.moderation.act(admin, id, body);
  }

  @Get('verifications')
  @Permit('verification.review')
  listVerifications(
    @CurrentAdmin() admin: AdminContext,
    @Query(new ZodPipe(verificationQuery))
    { cursor, limit, ...filter }: z.infer<typeof verificationQuery>,
  ) {
    return this.verifications.list(admin, filter, { cursor, limit });
  }

  @Post('verifications')
  @Permit('verification.review')
  openVerification(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(verificationInput))
    body: z.infer<typeof verificationInput>,
  ) {
    return this.verifications.create(admin, body);
  }

  @Get('verifications/:id')
  @Permit('verification.review')
  getVerification(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.verifications.get(admin, id);
  }

  @Get('verifications/:id/evidence')
  @Permit('verification.review')
  evidence(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.verifications.evidence(admin, id);
  }

  @Post('verifications/:id/decision')
  @HttpCode(200)
  @Permit('verification.review')
  decideVerification(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(verificationDecision))
    body: z.infer<typeof verificationDecision>,
  ) {
    return this.verifications.decide(admin, id, body);
  }

  @Get('business-claims')
  @Permit('verification.review')
  claims(
    @Query(new ZodPipe(claimQuery))
    { cursor, limit, ...filter }: z.infer<typeof claimQuery>,
  ) {
    return this.verifications.claims(filter, { cursor, limit });
  }

  @Get('business-claims/:id/evidence')
  @Permit('verification.review')
  claimEvidence(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.verifications.claimEvidence(admin, id);
  }

  @Get('business-changes')
  @Permit('listing.publish')
  businessChanges(
    @CurrentAdmin() admin: AdminContext,
    @Query(new ZodPipe(z.object(paging))) window: Paging,
  ) {
    return this.changes.list(admin, window);
  }

  @Post('business-changes/:id/decision')
  @HttpCode(204)
  @Permit('listing.publish')
  decideChange(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(changeDecision)) body: z.infer<typeof changeDecision>,
  ) {
    return this.changes.decide(admin, id, body);
  }

  @Post('business-claims/:id/decision')
  @HttpCode(200)
  @Permit('verification.review')
  decideClaim(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(claimDecision)) body: z.infer<typeof claimDecision>,
  ) {
    return this.verifications.decideClaim(admin, id, body);
  }

  @Get('privacy-requests')
  @Permit('privacy.manage')
  privacyRequests(
    @Query(new ZodPipe(privacyQuery))
    { cursor, limit, ...filter }: z.infer<typeof privacyQuery>,
  ) {
    return this.privacy.list(filter, { cursor, limit });
  }

  @Post('privacy-requests')
  @Permit('privacy.manage')
  openPrivacyRequest(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(privacyInput)) body: z.infer<typeof privacyInput>,
  ) {
    return this.privacy.create(admin, body);
  }

  @Get('privacy-requests/:id')
  @Permit('privacy.manage')
  getPrivacyRequest(@Param('id', uuidPipe) id: string) {
    return this.privacy.get(id);
  }

  @Post('privacy-requests/:id/decision')
  @HttpCode(200)
  @Permit('privacy.manage')
  decidePrivacyRequest(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(privacyDecision)) body: z.infer<typeof privacyDecision>,
  ) {
    return this.privacy.decide(admin, id, body);
  }
}
