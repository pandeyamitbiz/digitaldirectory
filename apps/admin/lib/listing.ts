import 'server-only';
import { notFound } from 'next/navigation';
import { api, ApiError } from './api';
import type { Import, ListingDetail, ResponsibilityDetail } from './types';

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

export const loadListing = (id: string) =>
  orNotFound(api<ListingDetail>(`/admin/entities/${encodeURIComponent(id)}`));
export const loadImport = (id: string) =>
  orNotFound(api<Import>(`/admin/imports/${encodeURIComponent(id)}`));
export const loadResponsibility = (id: string) =>
  orNotFound(
    api<ResponsibilityDetail>(
      `/admin/responsibilities/${encodeURIComponent(id)}`,
    ),
  );
