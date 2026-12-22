import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

export type Locale = 'en' | 'hi';

/** First supported language in Accept-Language. English when neither is asked for. */
export function parseLocale(header: string | undefined): Locale {
  for (const part of (header ?? '').split(',')) {
    const tag = part.trim().slice(0, 2).toLowerCase();
    if (tag === 'hi' || tag === 'en') return tag;
  }
  return 'en';
}

export const ReqLocale = createParamDecorator(
  (_: unknown, ctx: ExecutionContext) =>
    parseLocale(
      ctx.switchToHttp().getRequest<Request>().headers['accept-language'],
    ),
);
