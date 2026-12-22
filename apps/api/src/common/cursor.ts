import { createHmac, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { CONFIG, type AppEnv } from '../config.js';
import { Problem } from './problem.js';

const LIFETIME_MS = 15 * 60 * 1000;

/** Opaque, signed list cursors. One belongs to one query and lives 15 minutes. */
@Injectable()
export class CursorService {
  constructor(@Inject(CONFIG) private readonly config: AppEnv) {}

  encode(offset: number, query: unknown, now = Date.now()): string {
    const body = Buffer.from(
      JSON.stringify([offset, now + LIFETIME_MS]),
    ).toString('base64url');
    return `${body}.${this.sign(body, query)}`;
  }

  /** Returns the offset, or 0 when there is no cursor. */
  decode(cursor: string | undefined, query: unknown, now = Date.now()): number {
    if (!cursor) return 0;
    const [body = '', signature = ''] = cursor.split('.');
    const expected = Buffer.from(this.sign(body, query));
    const given = Buffer.from(signature);
    if (expected.length !== given.length || !timingSafeEqual(expected, given))
      throw invalid();
    const [offset, expires] = JSON.parse(
      Buffer.from(body, 'base64url').toString(),
    ) as [number, number];
    if (expires < now) throw invalid();
    return offset;
  }

  private sign(body: string, query: unknown): string {
    return createHmac('sha256', this.config.CURSOR_SECRET)
      .update(`${body}|${JSON.stringify(query)}`)
      .digest('base64url');
  }
}

const invalid = () =>
  new Problem(
    400,
    'VALIDATION_FAILED',
    'The list has expired. Load it again.',
    [{ path: 'cursor', message: 'Invalid or expired' }],
  );
