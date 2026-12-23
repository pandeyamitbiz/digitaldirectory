import { timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { Inject, Injectable } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { Request } from 'express';
import { CONFIG, type AppEnv } from '../config.js';

/**
 * Counts calls per client address. The public website calls from one server for
 * all its visitors, so with the shared key it may name the visitor instead.
 */
@Injectable()
export class ClientThrottlerGuard extends ThrottlerGuard {
  @Inject(CONFIG) private readonly config!: AppEnv;

  protected override async getTracker(req: Request): Promise<string> {
    const visitor = req.get('x-visitor-address');
    return visitor && isIP(visitor) && this.isWebsite(req.get('x-web-key'))
      ? visitor
      : (req.ip ?? '');
  }

  private isWebsite(key: string | undefined): boolean {
    const expected = Buffer.from(this.config.WEB_CLIENT_KEY);
    const given = Buffer.from(key ?? '');
    return (
      expected.length > 0 &&
      expected.length === given.length &&
      timingSafeEqual(expected, given)
    );
  }
}
