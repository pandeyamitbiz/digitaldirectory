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
import type { UserContext } from '../account/user-context.js';
import { CurrentUser, UserGuard } from '../account/user.guard.js';
import type { Paging } from '../admin/paging.js';
import { type Locale, ReqLocale } from '../common/locale.js';
import { paging, uuidPipe, ZodPipe } from '../common/validation.js';
import { BadgeService, verificationSubmit } from './badge.service.js';
import {
  branchInput,
  businessCreate,
  BusinessService,
  businessUpdate,
  statsQuery,
} from './business.service.js';
import { EnquiryService, phoneInput } from './enquiry.service.js';
import { claimInput, inviteInput, TeamService } from './team.service.js';

const page = new ZodPipe(z.object(paging));
const branchPipe = new ZodPipe(branchInput);

/** Businesses for the people who run them, and what customers send them. */
@Controller()
@UseGuards(UserGuard)
export class BusinessController {
  constructor(
    private readonly businesses: BusinessService,
    private readonly team: TeamService,
    private readonly enquiries: EnquiryService,
    private readonly badges: BadgeService,
  ) {}

  @Get('businesses/mine')
  mine(@CurrentUser() user: UserContext) {
    return this.businesses.mine(user);
  }

  @Post('businesses')
  create(
    @CurrentUser() user: UserContext,
    @Body(new ZodPipe(businessCreate)) body: z.infer<typeof businessCreate>,
  ) {
    return this.businesses.create(user, body);
  }

  @Post('businesses/claim')
  claim(
    @CurrentUser() user: UserContext,
    @Body(new ZodPipe(claimInput)) body: z.infer<typeof claimInput>,
  ) {
    return this.team.claim(user, body);
  }

  @Get('businesses/claims')
  claims(@CurrentUser() user: UserContext) {
    return this.team.claims(user);
  }

  @Post('businesses/claims/:id/withdraw')
  @HttpCode(200)
  withdrawClaim(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.team.withdrawClaim(user, id);
  }

  @Get('businesses/invites')
  invites(@CurrentUser() user: UserContext) {
    return this.team.invites(user);
  }

  @Post('businesses/invites/:id/accept')
  @HttpCode(204)
  accept(@CurrentUser() user: UserContext, @Param('id', uuidPipe) id: string) {
    return this.team.accept(user, id);
  }

  @Post('businesses/invites/:id/decline')
  @HttpCode(204)
  decline(@CurrentUser() user: UserContext, @Param('id', uuidPipe) id: string) {
    return this.team.decline(user, id);
  }

  @Get('businesses/:id')
  get(@CurrentUser() user: UserContext, @Param('id', uuidPipe) id: string) {
    return this.businesses.get(user, id);
  }

  @Patch('businesses/:id')
  update(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(businessUpdate)) body: z.infer<typeof businessUpdate>,
  ) {
    return this.businesses.update(user, id, body);
  }

  @Post('businesses/:id/branches')
  addBranch(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Body(branchPipe) body: z.infer<typeof branchInput>,
  ) {
    return this.businesses.addBranch(user, id, body);
  }

  @Patch('businesses/:id/branches/:branchId')
  updateBranch(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Param('branchId', uuidPipe) branchId: string,
    @Body(branchPipe) body: z.infer<typeof branchInput>,
  ) {
    return this.businesses.updateBranch(user, id, branchId, body);
  }

  @Delete('businesses/:id/branches/:branchId')
  @HttpCode(204)
  removeBranch(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Param('branchId', uuidPipe) branchId: string,
  ) {
    return this.businesses.removeBranch(user, id, branchId);
  }

  @Get('businesses/:id/stats')
  stats(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Query(new ZodPipe(statsQuery)) query: z.infer<typeof statsQuery>,
  ) {
    return this.businesses.stats(user, id, query);
  }

  @Get('businesses/:id/members')
  members(@CurrentUser() user: UserContext, @Param('id', uuidPipe) id: string) {
    return this.team.members(user, id);
  }

  @Post('businesses/:id/members')
  invite(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(inviteInput)) body: z.infer<typeof inviteInput>,
  ) {
    return this.team.invite(user, id, body);
  }

  @Delete('businesses/:id/members/:memberId')
  @HttpCode(204)
  removeMember(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Param('memberId', uuidPipe) memberId: string,
  ) {
    return this.team.remove(user, id, memberId);
  }

  @Get('businesses/:id/enquiries')
  listEnquiries(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Query(page) window: Paging,
  ) {
    return this.enquiries.list(user, id, window);
  }

  @Get('businesses/:id/enquiries/:enquiryId')
  enquiry(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Param('enquiryId', uuidPipe) enquiryId: string,
  ) {
    return this.enquiries.get(user, id, enquiryId);
  }

  @Post('businesses/:id/enquiries/:enquiryId/close')
  @HttpCode(200)
  closeEnquiry(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Param('enquiryId', uuidPipe) enquiryId: string,
  ) {
    return this.enquiries.close(user, id, enquiryId);
  }

  @Post('businesses/:id/enquiries/:enquiryId/reveal-phone')
  @HttpCode(200)
  revealPhone(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Param('enquiryId', uuidPipe) enquiryId: string,
  ) {
    return this.enquiries.revealPhone(user, id, enquiryId);
  }

  @Put('contact-requests/:id/phone')
  sharePhone(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(phoneInput)) body: z.infer<typeof phoneInput>,
    @ReqLocale() locale: Locale,
  ) {
    return this.enquiries.sharePhone(user, id, body, locale);
  }

  @Delete('contact-requests/:id/phone')
  @HttpCode(204)
  hidePhone(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.enquiries.hidePhone(user, id);
  }

  @Post('verification/submit')
  submitVerification(
    @CurrentUser() user: UserContext,
    @Body(new ZodPipe(verificationSubmit))
    body: z.infer<typeof verificationSubmit>,
  ) {
    return this.badges.submit(user, body);
  }

  @Get('verification')
  verifications(@CurrentUser() user: UserContext) {
    return this.badges.list(user);
  }
}
