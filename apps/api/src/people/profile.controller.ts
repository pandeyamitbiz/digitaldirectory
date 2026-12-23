import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import type { UserContext } from '../account/user-context.js';
import { CurrentUser, UserGuard } from '../account/user.guard.js';
import { type Locale, ReqLocale } from '../common/locale.js';
import { uuidPipe, ZodPipe } from '../common/validation.js';
import { ProfileType } from '../generated/prisma/enums.js';
import {
  type ProfileUpdate,
  profileUpdate,
  visibilityUpdate,
} from './profile-input.js';
import { contactMethodInput, ProfileService } from './profile.service.js';

const type = z.enum(ProfileType).default('PERSONAL');
const typeQuery = z.object({ type });
const previewQuery = z.object({
  type,
  as: z.enum(['REGISTERED', 'CONNECTION']).default('REGISTERED'),
});

@Controller('profiles/me')
@UseGuards(UserGuard)
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get()
  mine(@CurrentUser() user: UserContext) {
    return this.profiles.mine(user);
  }

  @Patch()
  save(
    @CurrentUser() user: UserContext,
    @Query(new ZodPipe(typeQuery)) query: z.infer<typeof typeQuery>,
    @Body(new ZodPipe(profileUpdate)) body: ProfileUpdate,
  ) {
    return this.profiles.save(user, query.type, body);
  }

  @Patch('visibility')
  setVisibility(
    @CurrentUser() user: UserContext,
    @Body(new ZodPipe(visibilityUpdate)) body: z.infer<typeof visibilityUpdate>,
    @ReqLocale() locale: Locale,
  ) {
    return this.profiles.setVisibility(user, body, locale);
  }

  @Get('preview')
  preview(
    @CurrentUser() user: UserContext,
    @Query(new ZodPipe(previewQuery)) query: z.infer<typeof previewQuery>,
  ) {
    return this.profiles.preview(
      user,
      query.type,
      query.as === 'CONNECTION' ? 'CONNECTION' : 'STRANGER',
    );
  }

  @Get('contact-methods')
  methods(@CurrentUser() user: UserContext) {
    return this.profiles.methods(user);
  }

  @Post('contact-methods')
  addMethod(
    @CurrentUser() user: UserContext,
    @Body(new ZodPipe(contactMethodInput))
    body: z.infer<typeof contactMethodInput>,
  ) {
    return this.profiles.addMethod(user, body);
  }

  @Delete('contact-methods/:id')
  @HttpCode(204)
  removeMethod(
    @CurrentUser() user: UserContext,
    @Param('id', uuidPipe) id: string,
  ) {
    return this.profiles.removeMethod(user, id);
  }
}
