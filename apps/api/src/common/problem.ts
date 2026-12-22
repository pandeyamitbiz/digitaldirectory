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
  ) {
    super(title, status);
  }
}

export const notFound = () => new Problem(404, 'NOT_FOUND', 'Not available');
