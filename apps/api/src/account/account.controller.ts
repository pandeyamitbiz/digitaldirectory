import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Ip,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { z } from 'zod';
import { type Locale, ReqLocale } from '../common/locale.js';
import { uuid, uuidPipe, ZodPipe } from '../common/validation.js';
import { AccountAuthService } from './account-auth.service.js';
import {
  AccountService,
  accountUpdate,
  deletionInput,
  privacyRequestInput,
} from './account.service.js';
import { consentInput, ConsentService } from './consent.service.js';
import { SignInCodeService } from './sign-in-code.service.js';
import type { UserContext } from './user-context.js';
import { CurrentUser, UserGuard } from './user.guard.js';

const phone = z.string().regex(/^\+[1-9]\d{7,14}$/);
// Changing a number needs a second proof, which is not built yet.
const codeRequest = z.object({
  phone,
  purpose: z.enum(['LOGIN', 'ACCOUNT_DELETION']),
});
const codeCheck = z.object({
  challengeId: uuid,
  code: z.string().regex(/^\d{6}$/),
  deviceName: z.string().trim().max(100).optional(),
  platform: z.enum(['android', 'ios', 'web']),
});
const refreshBody = z.object({ refreshToken: z.string().min(1).max(200) });

const SIGN_IN_LIMIT = { default: { limit: 20, ttl: 60_000 } };
const keyPipe = new ZodPipe(z.string().regex(/^[a-z0-9-]{1,60}$/));

@Controller()
export class SignInController {
  constructor(
    private readonly codes: SignInCodeService,
    private readonly auth: AccountAuthService,
    private readonly consents: ConsentService,
  ) {}

  @Post('auth/otp/request')
  @HttpCode(200)
  @Throttle(SIGN_IN_LIMIT)
  requestCode(
    @Body(new ZodPipe(codeRequest)) body: z.infer<typeof codeRequest>,
    @Ip() address: string,
  ) {
    return this.codes.request(body.phone, body.purpose, address);
  }

  @Post('auth/otp/verify')
  @HttpCode(200)
  @Throttle(SIGN_IN_LIMIT)
  signIn(
    @Body(new ZodPipe(codeCheck))
    { challengeId, code, ...device }: z.infer<typeof codeCheck>,
  ) {
    return this.auth.signIn(challengeId, code, device);
  }

  @Post('auth/refresh')
  @HttpCode(200)
  refresh(@Body(new ZodPipe(refreshBody)) body: z.infer<typeof refreshBody>) {
    return this.auth.refresh(body.refreshToken);
  }

  @Get('policies/:key')
  policy(@Param('key', keyPipe) key: string, @ReqLocale() locale: Locale) {
    return this.consents.readPolicy(key, locale);
  }
}

@Controller()
@UseGuards(UserGuard)
export class AccountController {
  constructor(
    private readonly auth: AccountAuthService,
    private readonly account: AccountService,
    private readonly consents: ConsentService,
  ) {}

  @Post('auth/logout')
  @HttpCode(204)
  logout(@CurrentUser() user: UserContext) {
    return this.auth.signOut(user.id, user.sessionId);
  }

  @Get('auth/sessions')
  sessions(@CurrentUser() user: UserContext) {
    return this.auth.sessions(user);
  }

  @Delete('auth/sessions/:id')
  @HttpCode(204)
  endSession(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.auth.signOut(user.id, id);
  }

  @Get('account')
  get(@CurrentUser() user: UserContext) {
    return this.account.get(user);
  }

  @Patch('account')
  update(
    @CurrentUser() user: UserContext,
    @Body(new ZodPipe(accountUpdate)) body: z.infer<typeof accountUpdate>,
  ) {
    return this.account.update(user, body);
  }

  @Delete('account')
  @HttpCode(202)
  remove(
    @CurrentUser() user: UserContext,
    @Body(new ZodPipe(deletionInput)) body: z.infer<typeof deletionInput>,
  ) {
    return this.account.requestDeletion(user, body);
  }

  @Get('consents')
  listConsents(@CurrentUser() user: UserContext) {
    return this.consents.list(user);
  }

  @Post('consents')
  giveConsent(
    @CurrentUser() user: UserContext,
    @Body(new ZodPipe(consentInput)) body: z.infer<typeof consentInput>,
  ) {
    return this.consents.give(user, body);
  }

  @Delete('consents/:id')
  @HttpCode(204)
  withdrawConsent(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.consents.withdraw(user, id);
  }

  @Get('privacy/requests')
  privacyRequests(@CurrentUser() user: UserContext) {
    return this.account.privacyRequests(user);
  }

  @Post('privacy/requests')
  askPrivacy(
    @CurrentUser() user: UserContext,
    @Body(new ZodPipe(privacyRequestInput))
    body: z.infer<typeof privacyRequestInput>,
  ) {
    return this.account.askPrivacy(user, body);
  }
}
