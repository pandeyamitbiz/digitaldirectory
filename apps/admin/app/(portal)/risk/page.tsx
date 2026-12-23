import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { one, Pager, pick, type SearchParams } from '@/components/table';
import { Choice, Status, Table } from '@/components/ui';
import { saveLimit } from '@/lib/people-actions';
import { api, currentAdmin } from '@/lib/api';
import type { AbuseLimit, Page, RiskAccount } from '@/lib/types';
import { ACCOUNT_STATUSES, date, TRUST_TIERS, word } from '@/lib/words';

export const metadata: Metadata = { title: 'Risk and limits' };

export default async function Risk({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = pick(params, 'trustTier');
  const [page, limits, me] = await Promise.all([
    api<Page<RiskAccount>>('/admin/fraud/accounts', {
      query: { ...query, cursor: one(params.cursor) },
    }),
    api<Page<AbuseLimit>>('/admin/abuse-limits'),
    currentAdmin(),
  ]);
  const mayChange = me.permissions.includes('fraud.configure');
  const names = [...new Set(limits.items.map((l) => l.key))];
  return (
    <>
      <h1>Risk and limits</h1>
      <h2>Accounts with warning signs</h2>
      <form className="filters" key={JSON.stringify(query)}>
        <Choice
          label="Trust level"
          name="trustTier"
          value={query.trustTier}
          empty="All"
          words={TRUST_TIERS}
        />
        <button>Show</button>
      </form>
      <Table
        head={['Account', 'Score', 'Signs', 'Trust level', 'Status']}
        empty="No account has a warning sign."
      >
        {page.items.map((a) => (
          <tr key={a.userId}>
            <td>
              {me.permissions.includes('user.view') ? (
                <Link href={`/accounts/${a.userId}`}>
                  {a.displayName ?? 'Account without a profile'}
                </Link>
              ) : (
                (a.displayName ?? 'Account without a profile')
              )}
            </td>
            <td>{a.score}</td>
            <td>
              {a.signals.map((s, i) => (
                <div key={i}>
                  {word({}, s.kind)} <small>{date(s.createdAt)}</small>
                </div>
              ))}
            </td>
            <td>{TRUST_TIERS[a.trustTier]}</td>
            <td>
              <Status code={a.status} words={ACCOUNT_STATUSES} />
            </td>
          </tr>
        ))}
      </Table>
      <Pager path="/risk" params={params} next={page.nextCursor} />

      <h2>Limits for each trust level</h2>
      <p>
        How often an account may do something in one day. They take effect when
        accounts open in the app.
      </p>
      <Table
        head={['Limit', ...Object.values(TRUST_TIERS)]}
        empty="No limit is set yet."
      >
        {names.map((key) => (
          <tr key={key}>
            <td>{word({}, key)}</td>
            {Object.keys(TRUST_TIERS).map((tier) => (
              <td key={tier}>
                {limits.items.find((l) => l.key === key && l.tier === tier)
                  ?.value ?? 'Not set'}
              </td>
            ))}
          </tr>
        ))}
      </Table>
      {mayChange ? (
        <>
          <h2>Set a limit</h2>
          <ActionForm action={saveLimit}>
            <label>
              Limit <small>Choose one, or type a new name</small>
              <input
                name="key"
                list="limits"
                pattern="[a-z][a-z_]{2,60}"
                title="Small letters and _"
                placeholder="contact_requests_per_day"
                required
              />
              <datalist id="limits">
                {names.map((key) => (
                  <option key={key} value={key} />
                ))}
              </datalist>
            </label>
            <Choice
              label="Trust level"
              name="tier"
              words={TRUST_TIERS}
              value="UNVERIFIED"
            />
            <label>
              Times a day
              <input
                name="value"
                type="number"
                min={0}
                max={1000000}
                required
              />
            </label>
            <button className="primary">Save the limit</button>
          </ActionForm>
        </>
      ) : null}
    </>
  );
}
