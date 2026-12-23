import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  HttpCode,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import type { UserContext } from '../account/user-context.js';
import { CurrentUser, UserGuard } from '../account/user.guard.js';
import type { Paging } from '../admin/paging.js';
import { type Locale, ReqLocale } from '../common/locale.js';
import { paging, uuid, uuidPipe, ZodPipe } from '../common/validation.js';
import { ConnectionService } from './connection.service.js';
import { NotificationService } from './notification.service.js';
import {
  acceptInput,
  rejectInput,
  requestInput,
  RequestService,
  statusFilter,
} from './request.service.js';
import { reportInput, SafetyService } from './safety.service.js';

const page = new ZodPipe(z.object(paging));
const incomingQuery = z.object({ status: statusFilter.optional(), ...paging });
const messageBody = z.object({ body: z.string().trim().min(1).max(2000) });

/** Requests, contacts, messages and safety. Every route needs a signed-in person. */
@Controller()
@UseGuards(UserGuard)
export class ContactController {
  constructor(
    private readonly requests: RequestService,
    private readonly connections: ConnectionService,
    private readonly safety: SafetyService,
    private readonly notifications: NotificationService,
  ) {}

  @Post('contact-requests')
  send(
    @CurrentUser() user: UserContext,
    @Headers('idempotency-key') key: string | undefined,
    @Body(new ZodPipe(requestInput)) body: z.infer<typeof requestInput>,
  ) {
    return this.requests.send(user, new ZodPipe(uuid).transform(key), body);
  }

  @Get('contact-requests/incoming')
  incoming(
    @CurrentUser() user: UserContext,
    @Query(new ZodPipe(incomingQuery))
    { status, ...window }: z.infer<typeof incomingQuery>,
  ) {
    return this.requests.incoming(user, status, window);
  }

  @Get('contact-requests/outgoing')
  outgoing(@CurrentUser() user: UserContext, @Query(page) window: Paging) {
    return this.requests.outgoing(user, window);
  }

  @Get('contact-requests/:id')
  request(@CurrentUser() user: UserContext, @Param('id', uuidPipe) id: string) {
    return this.requests.get(user, id);
  }

  @Post('contact-requests/:id/accept')
  @HttpCode(200)
  accept(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(acceptInput)) body: z.infer<typeof acceptInput>,
    @ReqLocale() locale: Locale,
  ) {
    return this.requests.accept(user, id, body, locale);
  }

  @Post('contact-requests/:id/reject')
  @HttpCode(200)
  reject(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(rejectInput)) body: z.infer<typeof rejectInput>,
  ) {
    return this.requests.reject(user, id, body);
  }

  @Post('contact-requests/:id/withdraw')
  @HttpCode(200)
  withdraw(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.requests.withdraw(user, id);
  }

  @Get('contacts')
  contacts(@CurrentUser() user: UserContext, @Query(page) window: Paging) {
    return this.connections.list(user, window);
  }

  @Post('contacts/:permissionId/reveal')
  @HttpCode(200)
  reveal(
    @CurrentUser() user: UserContext,
    @Param('permissionId', uuidPipe) id: string,
  ) {
    return this.connections.reveal(user, id);
  }

  @Delete('connections/:id')
  @HttpCode(204)
  disconnect(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.connections.remove(user, id);
  }

  @Delete('contact-permissions/:id')
  @HttpCode(204)
  stopSharing(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.connections.stopSharing(user, id);
  }

  @Get('conversations')
  conversations(@CurrentUser() user: UserContext, @Query(page) window: Paging) {
    return this.connections.conversations(user, window);
  }

  @Get('conversations/:id/messages')
  messages(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Query(page) window: Paging,
  ) {
    return this.connections.messages(user, id, window);
  }

  @Post('conversations/:id/messages')
  sendMessage(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(messageBody)) { body }: z.infer<typeof messageBody>,
  ) {
    return this.connections.send(user, id, body);
  }

  @Post('reports')
  report(
    @CurrentUser() user: UserContext,
    @Body(new ZodPipe(reportInput)) body: z.infer<typeof reportInput>,
  ) {
    return this.safety.report(user, body);
  }

  @Get('reports')
  reports(@CurrentUser() user: UserContext) {
    return this.safety.reports(user);
  }

  @Get('users/blocked')
  blocked(@CurrentUser() user: UserContext) {
    return this.safety.blocked(user);
  }

  @Post('users/:id/block')
  @HttpCode(204)
  block(@CurrentUser() user: UserContext, @Param('id', uuidPipe) id: string) {
    return this.safety.block(user, id);
  }

  @Delete('users/:id/block')
  @HttpCode(204)
  unblock(@CurrentUser() user: UserContext, @Param('id', uuidPipe) id: string) {
    return this.safety.unblock(user, id);
  }

  @Get('notifications')
  notices(
    @CurrentUser() user: UserContext,
    @Query(page) window: Paging,
    @ReqLocale() locale: Locale,
  ) {
    return this.notifications.list(user, window, locale);
  }

  @Post('notifications/read')
  @HttpCode(204)
  markRead(@CurrentUser() user: UserContext) {
    return this.notifications.markRead(user);
  }
}
