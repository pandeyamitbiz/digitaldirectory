import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  SetMetadata,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Problem } from '../common/problem.js';
import type { RequestWithId } from '../common/request-log.js';
import { AdminAuthService, sessionExpired } from './admin-auth.service.js';
import type { AdminContext } from './admin-context.js';
import type { Permission } from './roles.js';

const PERMISSION = 'admin-permission';
const SIGNED_IN = 'signed-in';

export type AdminRequest = RequestWithId & { admin?: AdminContext };

/** Lets in anyone who has one of these permissions. */
export const Permit = (...permissions: Permission[]) =>
  SetMetadata(PERMISSION, permissions);
/** For the few routes every administrator may use. */
export const SignedIn = () => SetMetadata(PERMISSION, SIGNED_IN);

export const CurrentAdmin = createParamDecorator(
  (_: unknown, context: ExecutionContext) =>
    context.switchToHttp().getRequest<AdminRequest>().admin!,
);

export function bearerToken(request: RequestWithId): string | undefined {
  const [scheme, token] = request.headers.authorization?.split(' ') ?? [];
  return scheme === 'Bearer' ? token : undefined;
}

export const forbidden = () =>
  new Problem(403, 'NOT_PERMITTED', 'Your role does not allow this');

/** A route without a declared permission is refused, so none can be left open by mistake. */
@Injectable()
export class AdminGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly auth: AdminAuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AdminRequest>();
    request.admin ??=
      (await this.auth.authenticate(bearerToken(request), request.id)) ??
      undefined;
    if (!request.admin) throw sessionExpired();
    const needed = this.reflector.get<
      Permission[] | typeof SIGNED_IN | undefined
    >(PERMISSION, context.getHandler());
    if (needed === SIGNED_IN) return true;
    if (!needed?.some((p) => request.admin!.can(p))) throw forbidden();
    return true;
  }
}
