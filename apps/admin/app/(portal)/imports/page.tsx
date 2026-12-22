import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { Picker } from '@/components/picker';
import { one, Pager, type SearchParams } from '@/components/table';
import { uploadImport } from '@/lib/actions';
import { api, request } from '@/lib/api';
import type { Import, Page } from '@/lib/types';
import { dateTime, STATUSES, TYPES } from '@/lib/words';

export const metadata: Metadata = { title: 'Imports' };

export default async function Imports({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const [page, districts] = await Promise.all([
    api<Page<Import>>('/admin/imports', {
      query: { cursor: one(params.cursor) },
    }),
    request<Page<{ id: string; name: string }>>('/locations'),
  ]);
  const district = districts.items[0];
  return (
    <>
      <h1>Imports</h1>
      <p>
        Upload a file from the public data scraper. Its records go to the review
        queue. None becomes public on its own.
      </p>
      <ActionForm action={uploadImport}>
        <label>
          Import file
          <input
            name="file"
            type="file"
            accept="application/json,.json"
            required
          />
        </label>
        <Picker
          name="locationId"
          label="District the records belong to"
          what="place"
          start={district && { id: district.id, label: district.name }}
        />
        <button className="primary">Upload</button>
      </ActionForm>
      <h2>Earlier imports</h2>
      {page.items.length ? (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>File</th>
                <th>Records</th>
                <th>Uploaded</th>
                <th>Status</th>
                <th>Ready</th>
                <th>Need a decision</th>
                <th>Applied</th>
              </tr>
            </thead>
            <tbody>
              {page.items.map((i) => (
                <tr key={i.id}>
                  <td>
                    <Link href={`/imports/${i.id}`}>
                      {i.fileName ?? i.sourceName}
                    </Link>
                  </td>
                  <td>
                    {i.rowCount} · {TYPES[i.recordType]}
                  </td>
                  <td>
                    {i.importedByName}
                    <br />
                    <small>{dateTime(i.createdAt)}</small>
                  </td>
                  <td>
                    <span className={`status ${i.status}`}>
                      {STATUSES[i.status]}
                    </span>
                  </td>
                  <td>{i.waiting}</td>
                  <td>{i.review}</td>
                  <td>{i.applied}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>Nothing has been imported yet.</p>
      )}
      <Pager path="/imports" params={params} next={page.nextCursor} />
    </>
  );
}
