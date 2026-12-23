import type { Metadata } from 'next';
import Link from 'next/link';
import { FactRow, History, Reference, ReviewForm } from '@/components/review';
import { currentAdmin } from '@/lib/api';
import { loadResponsibility } from '@/lib/listing';
import type { OfficeRef } from '@/lib/types';
import { dateTime, STATUSES } from '@/lib/words';

export const metadata: Metadata = { title: 'Responsibility' };

/** People see a post only while it is public itself, so say when it is not. */
const Office = ({ of }: { of: OfficeRef }) => (
  <>
    <Link href={`/listings/${of.id}`}>{of.name}</Link>
    {of.status === 'PUBLISHED' ? null : (
      <small> (not public: {STATUSES[of.status]?.toLowerCase()})</small>
    )}
  </>
);

export default async function ResponsibilityPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [record, me] = await Promise.all([
    params.then((p) => loadResponsibility(p.id)),
    currentAdmin(),
  ]);
  return (
    <>
      <div className="head">
        <h1>{record.title}</h1>
        {me.permissions.includes('listing.edit') ? (
          <Link className="button" href={`/responsibilities/${record.id}/edit`}>
            Edit
          </Link>
        ) : null}
      </div>
      <p>
        {record.categoryName} in {record.locationName} ·{' '}
        <span className={`status ${record.status}`}>
          {STATUSES[record.status]}
        </span>
      </p>
      {record.department.status === 'PUBLISHED' ? null : (
        <p className="message warn">
          The office is not public, so nobody sees this responsibility even
          after you publish it.
        </p>
      )}
      <div className="detail">
        <div>
          <dl>
            <FactRow name="Office">
              <Office of={record.department} />
            </FactRow>
            {record.designation ? (
              <FactRow name="Post">
                <Office of={record.designation} />
              </FactRow>
            ) : null}
            {record.titleHi ? (
              <FactRow name="Title in Hindi">{record.titleHi}</FactRow>
            ) : null}
            {record.procedure ? (
              <FactRow name="What to do">{record.procedure}</FactRow>
            ) : null}
            {record.procedureHi ? (
              <FactRow name="In Hindi">{record.procedureHi}</FactRow>
            ) : null}
            {record.complaintUrl ? (
              <FactRow name="Online complaint">
                <Reference text={record.complaintUrl} />
              </FactRow>
            ) : null}
            {record.escalation.length ? (
              <FactRow name="If nothing happens">
                <ol style={{ margin: 0, paddingLeft: 20 }}>
                  {record.escalation.map((e) => (
                    <li key={e.designation.id}>
                      <Office of={e.designation} />
                      {e.afterDays === undefined
                        ? null
                        : `, after ${e.afterDays} days`}
                      {e.note ? `. ${e.note}` : null}
                    </li>
                  ))}
                </ol>
              </FactRow>
            ) : null}
            <FactRow name="Source">{record.sourceName}</FactRow>
            <FactRow name="Page or document">
              <Reference text={record.sourceReference} />
            </FactRow>
            {record.lastVerifiedAt ? (
              <FactRow name="Last checked">
                {dateTime(record.lastVerifiedAt)}
              </FactRow>
            ) : null}
            {record.nextReviewAt ? (
              <FactRow name="Check again by">
                {dateTime(record.nextReviewAt)}
              </FactRow>
            ) : null}
          </dl>
          <ReviewForm
            kind="responsibilities"
            record={record}
            permissions={me.permissions}
          />
        </div>
        <div>
          <History entries={record.history} />
        </div>
      </div>
    </>
  );
}
