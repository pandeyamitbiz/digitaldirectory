import Link from 'next/link';
import { api, currentAdmin } from '@/lib/api';
import type { Dashboard } from '@/lib/types';
import { dateTime } from '@/lib/words';

export default async function Overview() {
  const me = await currentAdmin();
  if (!me.permissions.includes('dashboard.view'))
    return (
      <>
        <h1>Hello, {me.fullName}</h1>
        <p>Choose from the menu what you want to work on.</p>
      </>
    );
  const { queues, metrics, health } = await api<Dashboard>('/admin/dashboard');
  const lists = [
    { ...queues.cases, label: 'abuse cases to decide', href: '/cases' },
    {
      ...queues.privacyRequests,
      label: 'privacy requests to answer',
      href: '/privacy',
    },
    {
      ...queues.verifications,
      label: 'verifications to decide',
      href: '/verifications',
    },
    {
      ...queues.claims,
      label: 'business claims to decide',
      href: '/claims',
    },
    {
      ...queues.emergency,
      label: 'emergency contacts to approve',
      href: '/listings?status=PENDING_REVIEW&type=HELPLINE',
    },
    {
      ...queues.review,
      label: 'other listings to review',
      href: '/listings?status=PENDING_REVIEW',
    },
    {
      ...queues.dueForReview,
      label: 'public listings to check again',
      href: '/listings?dueForReview=true',
    },
    {
      ...queues.responsibilities,
      label: 'responsibilities to review',
      href: '/responsibilities?status=PENDING_REVIEW',
    },
    {
      ...queues.responsibilitiesDue,
      label: 'public responsibilities to check again',
      href: '/responsibilities?dueForReview=true',
    },
    ...(me.permissions.includes('data.import')
      ? [
          {
            ...queues.imports,
            label: 'imports waiting for a decision',
            href: '/imports',
          },
        ]
      : []),
    // A queue without a count belongs to someone else's role.
  ].filter((q) => q.count !== undefined);
  return (
    <>
      <h1>What needs you</h1>
      <div className="queues">
        {lists.map((q) => (
          <Link
            key={q.href}
            href={q.href}
            className={q.count ? undefined : 'none'}
          >
            <strong>{q.count}</strong>
            <span>{q.label}</span>
            {q.oldest ? <small>Oldest from {dateTime(q.oldest)}</small> : null}
          </Link>
        ))}
      </div>
      {health.searchUpdatesFailed ? (
        <p className="message error">
          {health.searchUpdatesFailed} search updates failed. Search may show
          old details. Look at the worker&apos;s log.
        </p>
      ) : null}
      <h2>Public now</h2>
      <p>
        {metrics.helplines} emergency contacts, {metrics.offices} government
        offices and posts, {metrics.organizations} businesses and institutions.
        {metrics.users === undefined
          ? null
          : ` ${metrics.users} people have an account.`}
      </p>
      <p className="hint">
        {health.searchUpdatesWaiting && health.oldestUpdate
          ? `${health.searchUpdatesWaiting} changes are on their way to search, the oldest from ${dateTime(health.oldestUpdate)}.`
          : 'Search is up to date.'}
      </p>
    </>
  );
}
