import Link from 'next/link';
import { api, currentAdmin } from '@/lib/api';
import type { Dashboard } from '@/lib/types';
import { dateTime } from '@/lib/words';

export default async function Overview() {
  const [{ queues, metrics, health }, me] = await Promise.all([
    api<Dashboard>('/admin/dashboard'),
    currentAdmin(),
  ]);
  const lists = [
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
  ];
  return (
    <>
      <h1>What needs you</h1>
      <div className="queues">
        {lists.map((q) => (
          <Link key={q.href} href={q.href}>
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
      </p>
      <p className="hint">
        {health.searchUpdatesWaiting && health.oldestUpdate
          ? `${health.searchUpdatesWaiting} changes are on their way to search, the oldest from ${dateTime(health.oldestUpdate)}.`
          : 'Search is up to date.'}
      </p>
    </>
  );
}
