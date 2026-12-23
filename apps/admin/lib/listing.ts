import 'server-only';
import { notFound } from 'next/navigation';
import { api, ApiError } from './api';
import type {
  Category,
  Page,
  Import,
  ListingDetail,
  ResponsibilityDetail,
} from './types';

async function orNotFound<T>(work: Promise<T>): Promise<T> {
  try {
    return await work;
  } catch (error) {
    if (
      error instanceof ApiError &&
      (error.status === 404 || error.status === 400)
    )
      notFound();
    throw error;
  }
}

/** One record by its id. A wrong id shows the "not found" page. */
export const loadRecord = <T>(path: string, id: string) =>
  orNotFound(api<T>(`/admin/${path}/${encodeURIComponent(id)}`));
export const loadListing = (id: string) =>
  loadRecord<ListingDetail>('entities', id);
export const loadImport = (id: string) => loadRecord<Import>('imports', id);
export const loadResponsibility = (id: string) =>
  loadRecord<ResponsibilityDetail>('responsibilities', id);

interface CategoryNode extends Category {
  children?: CategoryNode[];
}
const flatten = (nodes: CategoryNode[]): Category[] =>
  nodes.flatMap(({ children = [], ...c }) => [c, ...flatten(children)]);

/** Every category in one list. The API puts the smaller ones inside the larger ones. */
export const loadCategories = async (kind?: string) =>
  flatten(
    (await api<Page<CategoryNode>>('/categories', { query: { kind } })).items,
  );
