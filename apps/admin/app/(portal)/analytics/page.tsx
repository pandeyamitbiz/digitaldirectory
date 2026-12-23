import type { Metadata } from 'next';
import { pick, type SearchParams } from '@/components/table';
import { Table } from '@/components/ui';
import { api, ApiError } from '@/lib/api';
import type { Analytics } from '@/lib/types';
import { date } from '@/lib/words';

export const metadata: Metadata = { title: 'Usage' };

/** "Nothing counted" and 0% are different answers. */
const percent = (rate: number | undefined) =>
  rate === undefined
    ? 'Nothing to count yet'
    : rate.toLocaleString('en-IN', {
        style: 'percent',
        maximumFractionDigits: 1,
      });
const count = (n: number) => n.toLocaleString('en-IN');

export default async function Usage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const asked = pick(await searchParams, 'from', 'to');
  let refusal: string | undefined;
  const figures = await api<Analytics>('/admin/analytics', {
    query: asked,
  }).catch((error: unknown) => {
    if (!(error instanceof ApiError) || error.status !== 400) throw error;
    refusal = error.fields[0]?.message ?? error.message;
    return undefined;
  });
  return (
    <>
      <h1>Usage</h1>
      <form className="filters" key={JSON.stringify(asked)}>
        <label>
          From
          <input
            name="from"
            type="date"
            defaultValue={asked.from ?? figures?.from}
          />
        </label>
        <label>
          To
          <input name="to" type="date" defaultValue={asked.to ?? figures?.to} />
        </label>
        <button>Show</button>
      </form>
      {refusal ? (
        <p className="message error" role="alert">
          {refusal}
        </p>
      ) : null}
      {figures ? (
        <>
          <p>
            {date(figures.from)} to {date(figures.to)}. Totals only, for
            everyone together.
          </p>
          <dl className="figures">
            <div>
              <dt>People found and used something, or agreed to connect</dt>
              <dd>{count(figures.northStar)}</dd>
            </div>
            <div>
              <dt>Searches</dt>
              <dd>{count(figures.searches)}</dd>
            </div>
            <div>
              <dt>Searches that found something</dt>
              <dd>{percent(figures.searchSuccessRate)}</dd>
            </div>
            <div>
              <dt>Searches where a result was opened</dt>
              <dd>{percent(figures.searchUseRate)}</dd>
            </div>
            <div>
              <dt>Contact requests answered</dt>
              <dd>{count(figures.requests)}</dd>
            </div>
            <div>
              <dt>Of those, accepted</dt>
              <dd>{percent(figures.requestAcceptanceRate)}</dd>
            </div>
            <div>
              <dt>New accounts still in use after 30 days</dt>
              <dd>{percent(figures.retention30Day)}</dd>
            </div>
          </dl>
          <h2>Searches that found nothing</h2>
          <p>
            Each one is a hint for a missing listing, category or word people
            use. Phone numbers and email addresses are taken out before they are
            kept.
          </p>
          <Table
            head={['Searched for', 'Times']}
            empty="Every search found something."
          >
            {figures.zeroResultQueries.map((q) => (
              <tr key={q.query}>
                <td>{q.query}</td>
                <td>{count(q.count)}</td>
              </tr>
            ))}
          </Table>
        </>
      ) : null}
    </>
  );
}
