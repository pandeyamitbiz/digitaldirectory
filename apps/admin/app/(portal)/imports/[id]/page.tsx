import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { one, Pager, type SearchParams } from '@/components/table';
import { decideImport } from '@/lib/actions';
import { api, currentAdmin } from '@/lib/api';
import { loadImport } from '@/lib/listing';
import type { Category, ImportRow, Page } from '@/lib/types';
import { NOTES, STATUSES, TYPES, word } from '@/lib/words';

export const metadata: Metadata = { title: 'Import' };

export default async function ImportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<SearchParams>;
}) {
  const { id } = await params;
  const search = await searchParams;
  const file = await loadImport(id);
  const show = one(search.show) ?? (file.review ? 'review' : 'all');
  const [rows, categories, me] = await Promise.all([
    api<Page<ImportRow>>(`/admin/imports/${file.id}/rows`, {
      query: {
        needsReview: show === 'review' ? 'true' : undefined,
        status: show === 'rejected' ? 'REJECTED' : undefined,
        cursor: one(search.cursor),
      },
    }),
    api<Page<Category>>('/categories', { query: { kind: 'EMERGENCY' } }),
    currentAdmin(),
  ]);
  const isPlaces = file.recordType === 'LOCATION';
  const blocked =
    isPlaces && (!file.publishAllowed || file.importedById === me.id);
  const tabs = {
    review: `Need a decision (${file.review})`,
    rejected: `Not used (${file.rejected + file.invalid})`,
    all: `All (${file.rowCount})`,
  };
  return (
    <>
      <h1>{file.fileName ?? file.sourceName}</h1>
      <p>
        {TYPES[file.recordType]} from {file.sourceName} ·{' '}
        <span className={`status ${file.status}`}>{STATUSES[file.status]}</span>
      </p>
      <p>
        {file.waiting} ready to apply, {file.review} need a decision,{' '}
        {file.applied} applied, {file.rejected} not used, {file.invalid} with
        errors.
      </p>
      {file.publishAllowed ? null : (
        <p className="message warn">
          This source has not given permission to publish.{' '}
          {isPlaces
            ? 'Places are public at once, so they cannot be applied yet.'
            : 'You can apply and review the records, but not publish them.'}
        </p>
      )}
      {isPlaces && file.publishAllowed && file.importedById === me.id ? (
        <p className="message warn">
          You uploaded these places, so someone else must apply them.
        </p>
      ) : null}
      {file.waiting ? (
        <ActionForm action={decideImport}>
          <input type="hidden" name="id" value={file.id} />
          <label>
            Reason
            <input
              name="reason"
              minLength={3}
              maxLength={500}
              required
              placeholder="Compared ten rows with the source page"
            />
          </label>
          <div className="buttons">
            <button
              className="primary"
              name="decision"
              value="APPLY"
              disabled={blocked}
            >
              Apply {file.waiting} {isPlaces ? 'places' : 'records for review'}
            </button>
            <button name="decision" value="REJECT">
              Reject the whole file
            </button>
          </div>
        </ActionForm>
      ) : null}

      <nav className="pager" aria-label="Rows to show">
        {Object.entries(tabs).map(([key, label]) => (
          <Link
            key={key}
            href={`/imports/${file.id}?show=${key}`}
            aria-current={show === key ? 'page' : undefined}
            style={show === key ? { fontWeight: 700 } : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Row</th>
              <th>Record</th>
              <th>Status</th>
              <th>Decision</th>
            </tr>
          </thead>
          <tbody>
            {rows.items.map((r) => (
              <tr key={r.id}>
                <td>{r.rowNumber}</td>
                <td>
                  <strong>{r.payload.name}</strong>
                  <br />
                  {r.payload.contactPoints.map((c) => c.value).join(', ')}
                  {isPlaces ? <PlaceAbove details={r.payload.details} /> : null}
                  {r.payload.flags.length ? (
                    <small style={{ display: 'block' }}>
                      {r.payload.flags.map((f) => word({}, f)).join(', ')}
                    </small>
                  ) : null}
                  {/^https?:\/\//.test(r.payload.provenance.sourceUrl) ? (
                    <a
                      href={r.payload.provenance.sourceUrl}
                      rel="noreferrer"
                      target="_blank"
                    >
                      Source page
                    </a>
                  ) : null}
                </td>
                <td>
                  <span className={`status ${r.status}`}>
                    {r.reviewNote && r.status === 'SUBMITTED'
                      ? STATUSES.IN_REVIEW
                      : STATUSES[r.status]}
                  </span>
                  {r.entityId ? (
                    <>
                      <br />
                      <Link href={`/listings/${r.entityId}`}>
                        Open the listing
                      </Link>
                    </>
                  ) : null}
                </td>
                <td>
                  {r.errors?.map((e) => (
                    <p key={e}>{e}</p>
                  ))}
                  {r.reviewNote && r.status === 'SUBMITTED' ? (
                    <>
                      <p>
                        {word(NOTES, r.reviewNote)}.{' '}
                        {r.duplicateOfId ? (
                          <Link href={`/listings/${r.duplicateOfId}`}>
                            Open the other record
                          </Link>
                        ) : null}
                      </p>
                      <ActionForm action={decideImport}>
                        <input type="hidden" name="id" value={file.id} />
                        <input type="hidden" name="rowId" value={r.id} />
                        {file.recordType === 'HELPLINE' ? (
                          <label>
                            Emergency category
                            <select name="categoryId" defaultValue="">
                              <option value="">
                                As suggested by the import
                              </option>
                              {categories.items.map((c) => (
                                <option key={c.id} value={c.id}>
                                  {c.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        ) : null}
                        <label>
                          Reason
                          <input
                            name="reason"
                            minLength={3}
                            maxLength={500}
                            required
                          />
                        </label>
                        <div className="buttons">
                          {r.reviewNote === 'NOT_SUPPORTED' ||
                          r.reviewNote === 'NO_DEPARTMENT' ? null : (
                            <button
                              name="decision"
                              value="APPLY"
                              disabled={blocked}
                            >
                              Apply
                            </button>
                          )}
                          <button name="decision" value="REJECT">
                            Do not use
                          </button>
                        </div>
                      </ActionForm>
                    </>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.items.length ? null : <p>No rows here.</p>}
      <Pager
        path={`/imports/${file.id}`}
        params={{ ...search, show }}
        next={rows.nextCursor}
      />
    </>
  );
}

/** Where the import wants to put a place, which is what a reviewer has to judge. */
function PlaceAbove({ details }: { details: Record<string, unknown> }) {
  const parent = details.parent as { name: string } | null;
  return (
    <>
      {word({}, String(details.type))} under {parent?.name ?? 'nothing'}
    </>
  );
}
