import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { bearerToken } from '../admin/admin.guard.js';
import type { RequestWithId } from '../common/request-log.js';
import { AccountAuthService, sessionExpired } from './account-auth.service.js';
import type { UserContext } from './user-context.js';

type UserRequest = RequestWithId & { user?: UserContext };

export const CurrentUser = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<UserRequest>().user!,
);
/** The signed-in person, or undefined for a guest. Needs OptionalUserGuard. */
export const Viewer = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<UserRequest>().user,
);

/** For routes a guest may use too. A token that no longer works is refused, not ignored. */
@Injectable()
export class OptionalUserGuard implements CanActivate {
  constructor(private readonly auth: AccountAuthService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<UserRequest>();
    const token = bearerToken(request);
    if (!token) return true;
    request.user =
      (await this.auth.authenticate(token, request.id)) ?? undefined;
    if (!request.user) throw sessionExpired();
    return true;
  }
}

@Injectable()
export class UserGuard extends OptionalUserGuard {
  override async canActivate(context: ExecutionContext): Promise<boolean> {
    await super.canActivate(context);
    if (!context.switchToHttp().getRequest<UserRequest>().user)
      throw sessionExpired();
    return true;
  }
}
