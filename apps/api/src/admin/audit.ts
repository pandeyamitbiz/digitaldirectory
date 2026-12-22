import type { Prisma } from '../generated/prisma/client.js';
import type { AdminContext } from './admin-context.js';

export interface AuditDetails {
  objectType: string;
  objectId?: string;
  reason?: string;
  metadata?: Prisma.InputJsonValue;
}

/** Writes to the append-only log. Pass the transaction of the change it describes. */
export async function audit(
  db: Prisma.TransactionClient,
  admin: Pick<AdminContext, 'id' | 'requestId'>,
  action: string,
  details: AuditDetails,
): Promise<void> {
  await db.auditLog.create({
    data: {
      actorType: 'ADMIN',
      actorId: admin.id,
      requestId: admin.requestId,
      action,
      ...details,
    },
  });
}
