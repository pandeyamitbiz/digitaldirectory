import { HttpException } from '@nestjs/common';

export interface FieldProblem {
  path: string;
  message: string;
}

/** An error with a stable code that the app can switch on. */
export class Problem extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    readonly title: string,
    readonly fields?: FieldProblem[],
    /** Sent as Retry-After. */
    readonly retryAfterSeconds?: number,
  ) {
    super(title, status);
  }
}

/** A quota or a waiting time, with the moment it ends. */
export const tryAfter = (code: string, title: string, at: Date) =>
  new Problem(
    429,
    code,
    title,
    undefined,
    Math.max(1, Math.ceil((at.getTime() - Date.now()) / 1000)),
  );

export const badField = (path: string, message: string) =>
  new Problem(400, 'VALIDATION_FAILED', 'The request is not valid', [
    { path, message },
  ]);

export const notFound = () => new Problem(404, 'NOT_FOUND', 'Not available');
