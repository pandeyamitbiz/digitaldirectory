import type { Metadata } from 'next';
import Link from 'next/link';
import { ActionForm } from '@/components/action-form';
import { RevealForm } from '@/components/reveal-form';
import { FactRow, History } from '@/components/review';
import { Choice, Status } from '@/components/ui';
import { actOnAccount, setTrust } from '@/lib/people-actions';
import { currentAdmin } from '@/lib/api';
import { loadRecord } from '@/lib/listing';
import type { AccountDetail } from '@/lib/types';
import {
  ACCOUNT_STATUSES,
  dateTime,
  STATUSES,
  TRUST_TIERS,
  word,
} from '@/lib/words';

export const metadata: Metadata = { title: 'Account' };

const CASES = {
  MODERATION: {
    label: 'Abuse case',
    path: '/cases',
    permission: 'moderation.review',
  },
  PRIVACY: {
    label: 'Privacy request',
    path: '/privacy',
    permission: 'privacy.manage',
  },
  VERIFICATION: {
    label: 'Verification',
    path: '/verifications',
    permission: 'verification.review',
  },
};
const PROFILES: Record<string, string> = {
  PERSONAL: 'Personal profile',
  PROFESSIONAL: 'Professional profile',
};

export default async function AccountPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const [user, me] = await Promise.all([
    params.then((p) => loadRecord<AccountDetail>('users', p.id)),
    currentAdmin(),
  ]);
  const can = (permission: string) => me.permissions.includes(permission);
  const isClosed = ['DELETED', 'DELETION_PENDING'].includes(user.status);
  const mine = user.openCases.filter((c) => c.isMine);
  return (
    <>
      <h1>{user.displayName ?? 'Account without a profile'}</h1>
      <p>
        Account · <Status code={user.status} words={ACCOUNT_STATUSES} />
      </p>
      <div className="detail">
        <div>
          <dl>
            <FactRow name="Phone">{user.phoneMasked ?? 'None'}</FactRow>
            <FactRow name="Email">
              {user.hasEmail ? 'Given, hidden' : 'None'}
            </FactRow>
            <FactRow name="Trust level">{TRUST_TIERS[user.trustTier]}</FactRow>
            <FactRow name="Since">{dateTime(user.createdAt)}</FactRow>
            <FactRow name="Open reports">{user.openReports}</FactRow>
            {user.profiles.map((p) => (
              <FactRow key={p.id} name={word(PROFILES, p.type)}>
                {p.displayName} <Status code={p.status} words={STATUSES} />
              </FactRow>
            ))}
            {user.openCases.length ? (
              <FactRow name="Open cases">
                {user.openCases.map((c) => {
                  const { label, path, permission } = CASES[c.kind];
                  return (
                    <div key={c.id}>
                      {can(permission) ? (
                        <Link href={`${path}/${c.id}`}>{label}</Link>
                      ) : (
                        label
                      )}
                      {c.isMine ? ' (yours)' : null}
                    </div>
                  );
                })}
              </FactRow>
            ) : null}
          </dl>

          {can('pii.reveal') && !isClosed ? (
            <>
              <h2>Private details</h2>
              {mine.length ? (
                <>
                  <p>
                    One detail, for one case that you work on. The audit log
                    records that you looked, and why.
                  </p>
                  <RevealForm
                    accountId={user.id}
                    hasEmail={Boolean(user.hasEmail)}
                    cases={mine.map((c) => ({
                      id: c.id,
                      label: CASES[c.kind].label,
                    }))}
                  />
                </>
              ) : (
                <p>
                  To see the phone number or email, take an open case about this
                  account first.
                </p>
              )}
            </>
          ) : null}

          {can('user.restrict') && !isClosed ? (
            <>
              <h2>Limit this account</h2>
              <p className="hint">
                It takes effect in the app when accounts open there.
              </p>
              <ActionForm action={actOnAccount} key={user.status}>
                <input type="hidden" name="id" value={user.id} />
                <label>
                  Why
                  <input name="reason" minLength={3} maxLength={500} required />
                </label>
                <div className="buttons">
                  {user.status === 'ACTIVE' ? null : (
                    <button className="primary" name="decision" value="RESTORE">
                      Restore
                    </button>
                  )}
                  {user.status === 'RESTRICTED' ? null : (
                    <button name="decision" value="RESTRICT">
                      Restrict
                    </button>
                  )}
                  {user.status === 'SUSPENDED' ? null : (
                    <button name="decision" value="SUSPEND">
                      Suspend
                    </button>
                  )}
                </div>
              </ActionForm>
            </>
          ) : null}

          {can('fraud.configure') && !isClosed ? (
            <>
              <h2>Trust level</h2>
              <ActionForm action={setTrust} key={user.trustTier}>
                <input type="hidden" name="id" value={user.id} />
                <Choice
                  label="Level"
                  name="trustTier"
                  words={TRUST_TIERS}
                  value={user.trustTier}
                />
                <label>
                  Why
                  <input name="reason" minLength={3} maxLength={500} required />
                </label>
                <button>Change the level</button>
              </ActionForm>
            </>
          ) : null}
        </div>
        <div>
          <History entries={user.history} />
        </div>
      </div>
    </>
  );
}
