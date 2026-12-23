import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  Logger,
} from '@nestjs/common';
import type { Response } from 'express';
import { Problem } from './problem.js';
import type { RequestWithId } from './request-log.js';

const CODES: Record<number, [code: string, title: string]> = {
  400: ['VALIDATION_FAILED', 'The request is not valid'],
  404: ['NOT_FOUND', 'Not available'],
  413: ['PAYLOAD_TOO_LARGE', 'The request is too large'],
  429: ['RATE_LIMITED', 'Too many requests. Wait and try again.'],
};

/** Turns every error into RFC 9457 problem JSON and hides internal messages. */
@Catch()
export class ProblemFilter implements ExceptionFilter {
  private readonly logger = new Logger('Error');

  catch(error: unknown, host: ArgumentsHost) {
    const http = host.switchToHttp();
    const request = http.getRequest<RequestWithId>();
    const response = http.getResponse<Response>();
    const status = statusOf(error);
    const [code, title] =
      error instanceof Problem
        ? [error.code, error.title]
        : (CODES[status] ??
          (status < 500
            ? ['REQUEST_FAILED', 'The request failed']
            : ['INTERNAL', 'Something went wrong']));

    if (status >= 500) {
      // The message can hold query values, so only the error name and its location are logged.
      const frame =
        error instanceof Error
          ? error.stack?.split('\n').find((l) => l.trim().startsWith('at '))
          : undefined;
      this.logger.error(
        JSON.stringify({
          requestId: request.id,
          error: error instanceof Error ? error.name : 'unknown',
          at: frame?.trim(),
        }),
      );
    }

    if (error instanceof Problem && error.retryAfterSeconds)
      response.setHeader('Retry-After', error.retryAfterSeconds);
    response
      .status(status)
      .type('application/problem+json')
      .send(
        JSON.stringify({
          type: 'about:blank',
          title,
          status,
          code,
          requestId: request.id,
          ...(error instanceof Problem && error.fields
            ? { fields: error.fields }
            : {}),
        }),
      );
  }
}

function statusOf(error: unknown): number {
  if (error instanceof HttpException) return error.getStatus();
  // Errors from the body parser carry a status but are not HttpExceptions.
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === 'number' && status >= 400 && status < 500
    ? status
    : 500;
}
