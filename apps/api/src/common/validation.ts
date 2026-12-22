import { PipeTransform } from '@nestjs/common';
import { z } from 'zod';
import { Problem } from './problem.js';

export class ZodPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: z.ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value ?? {});
    if (result.success) return result.data;
    throw new Problem(
      400,
      'VALIDATION_FAILED',
      'The request is not valid',
      result.error.issues.map((i) => ({
        path: i.path.join('.'),
        message: i.message,
      })),
    );
  }
}

export const uuid = z.guid();
export const uuidPipe = new ZodPipe(uuid);
export const queryText = z.string().trim().max(200);
export const queryBoolean = z
  .enum(['true', 'false'])
  .transform((v) => v === 'true');
export const paging = {
  cursor: z.string().max(500).optional(),
  limit: z.coerce.number().int().min(1).max(20).default(20),
};
