import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { EvidenceForm } from '@/components/evidence-form';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Status, Table } from '@/components/ui';
import { decideClaim } from '@/lib/people-actions';
import { api, currentAdmin } from '@/lib/api';
import type { Claim, Page } from '@/lib/types';
import { CASE_STATUSES, dateTime, only } from '@/lib/words';

export const metadata: Metadata = { title: 'Business claims' };

const CHOICES = only(
  CASE_STATUSES,
  'SUBMITTED',
  'IN_REVIEW',
  'APPROVED',
  'REJECTED',
  'WITHDRAWN',
);

export default async function Claims({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'status');
  const [page, me] = await Promise.all([
    api<Page<Claim>>('/admin/business-claims', {
      query: { ...query, cursor: one(params.cursor) },
    }),
    currentAdmin(),
  ]);
  return (
    <>
      <h1>Business claims</h1>
      <p>
        Someone says that a listed business is theirs. Approving lets them run
        the listing, so call the number on the listing first.
      </p>
      <form className="filters" key={JSON.stringify(query)}>
        <Choice
          label="Status"
          name="status"
          value={query.status}
          empty="Still to do"
          words={CHOICES}
        />
        <button>Show</button>
      </form>
      <Table
        head={['Business', 'Claimed by', 'Asked on', 'Status', 'Decision']}
        empty="No claim matches."
      >
        {page.items.map((c) => {
          const claimant = c.claimantName ?? 'Account without a profile';
          return (
            <tr key={c.id}>
              <td>
                <Link href={`/listings/${c.organizationId}`}>
                  {c.organizationName}
                </Link>
              </td>
              <td>
                {me.permissions.includes('user.view') ? (
                  <Link href={`/accounts/${c.claimantId}`}>{claimant}</Link>
                ) : (
                  claimant
                )}
              </td>
              <td>{dateTime(c.createdAt)}</td>
              <td>
                <Status code={c.status} words={CASE_STATUSES} />
              </td>
              <td>
                {c.decisionNote}
                {c.hasEvidence &&
                ['SUBMITTED', 'IN_REVIEW'].includes(c.status) ? (
                  <EvidenceForm kind="business-claims" id={c.id} />
                ) : null}
                {['SUBMITTED', 'IN_REVIEW'].includes(c.status) ? (
                  <details>
                    <summary>Decide</summary>
                    <ActionForm action={decideClaim}>
                      <input type="hidden" name="id" value={c.id} />
                      <label>
                        How you checked, or why not
                        <input
                          name="reason"
                          minLength={3}
                          maxLength={500}
                          required
                        />
                      </label>
                      <div className="buttons">
                        <button
                          className="primary"
                          name="decision"
                          value="APPROVE"
                        >
                          Approve
                        </button>
                        <button name="decision" value="REJECT">
                          Refuse
                        </button>
                      </div>
                    </ActionForm>
                  </details>
                ) : null}
              </td>
            </tr>
          );
        })}
      </Table>
      <Pager path="/claims" params={params} next={page.nextCursor} />
    </>
  );
}
