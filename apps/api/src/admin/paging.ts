import type { CursorService } from '../common/cursor.js';
import { compact } from '../discovery/entity-view.js';

export interface Paging {
  cursor?: string;
  limit: number;
}

/** Reads one row more than asked, so the last page is known without a count. */
export async function pageOf<Row, View>(
  cursors: CursorService,
  filter: object,
  { cursor, limit }: Paging,
  read: (window: { skip: number; take: number }) => Promise<Row[]>,
  view: (row: Row) => View,
) {
  const skip = cursors.decode(cursor, filter);
  const rows = await read({ skip, take: limit + 1 });
  return compact({
    items: rows.slice(0, limit).map((row) => view(row)),
    nextCursor:
      rows.length > limit ? cursors.encode(skip + limit, filter) : undefined,
  });
}
