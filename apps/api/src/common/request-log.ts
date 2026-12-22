import { randomUUID } from 'node:crypto';
import { Logger } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

export type RequestWithId = Request & { id: string };

const logger = new Logger('Request');

/**
 * Gives each request an id and logs one line per request.
 * The log holds the route pattern only. Query text, path values and bodies can
 * contain phone numbers, so they are never written.
 */
export function requestLog(req: Request, res: Response, next: NextFunction) {
  const id = randomUUID();
  (req as RequestWithId).id = id;
  res.setHeader('X-Request-Id', id);
  const started = performance.now();
  res.on('finish', () => {
    const route =
      (req.route as { path?: string } | undefined)?.path ?? 'unmatched';
    logger.log(
      JSON.stringify({
        requestId: id,
        method: req.method,
        route,
        status: res.statusCode,
        ms: Math.round(performance.now() - started),
      }),
    );
  });
  next();
}
