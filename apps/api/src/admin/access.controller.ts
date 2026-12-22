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
import { paging, queryText, uuidPipe, ZodPipe } from '../common/validation.js';
import {
  AccessService,
  adminChange,
  inviteInput,
  roleChange,
  roleInput,
} from './access.service.js';
import type { AdminContext } from './admin-context.js';
import { AdminGuard, CurrentAdmin, Permit } from './admin.guard.js';

const adminQuery = z.object({ q: queryText.optional(), ...paging });

@Controller('admin')
@UseGuards(AdminGuard)
export class AccessController {
  constructor(private readonly access: AccessService) {}

  @Get('admins')
  @Permit('rbac.manage')
  list(
    @Query(new ZodPipe(adminQuery))
    { cursor, limit, ...filter }: z.infer<typeof adminQuery>,
  ) {
    return this.access.admins(filter, { cursor, limit });
  }

  @Post('admins')
  @Permit('rbac.manage')
  invite(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(inviteInput)) body: z.infer<typeof inviteInput>,
  ) {
    return this.access.invite(admin, body);
  }

  @Get('admins/:id')
  @Permit('rbac.manage')
  get(@Param('id', uuidPipe) id: string) {
    return this.access.admin(id);
  }

  @Patch('admins/:id')
  @Permit('rbac.manage')
  update(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(adminChange)) body: z.infer<typeof adminChange>,
  ) {
    return this.access.update(admin, id, body);
  }

  @Post('admins/:id/reset')
  @HttpCode(200)
  @Permit('rbac.manage')
  reset(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.access.reset(admin, id);
  }

  @Get('roles')
  @Permit('rbac.manage')
  roles(@CurrentAdmin() admin: AdminContext) {
    return this.access.roles(admin);
  }

  @Post('roles')
  @Permit('rbac.manage')
  createRole(
    @CurrentAdmin() admin: AdminContext,
    @Body(new ZodPipe(roleInput)) body: z.infer<typeof roleInput>,
  ) {
    return this.access.createRole(admin, body);
  }

  @Put('roles/:id')
  @Permit('rbac.manage')
  updateRole(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
    @Body(new ZodPipe(roleChange)) body: z.infer<typeof roleChange>,
  ) {
    return this.access.updateRole(admin, id, body);
  }

  @Delete('roles/:id')
  @HttpCode(204)
  @Permit('rbac.manage')
  async deleteRole(
    @CurrentAdmin() admin: AdminContext,
    @Param('id', uuidPipe) id: string,
  ) {
    await this.access.deleteRole(admin, id);
  }
}
