import type { ReactNode } from 'react';
import { Nav } from '@/components/nav';
import { signOut } from '@/lib/actions';
import { currentAdmin } from '@/lib/api';

const GROUPS = [
  {
    pages: [{ href: '/', label: 'Overview', permission: 'dashboard.view' }],
  },
  {
    label: 'Work',
    pages: [
      { href: '/cases', label: 'Abuse cases', permission: 'moderation.review' },
      {
        href: '/verifications',
        label: 'Verifications',
        permission: 'verification.review',
      },
      {
        href: '/claims',
        label: 'Business claims',
        permission: 'verification.review',
      },
      {
        href: '/business-changes',
        label: 'Changes by owners',
        permission: 'listing.publish',
      },
      {
        href: '/privacy',
        label: 'Privacy requests',
        permission: 'privacy.manage',
      },
    ],
  },
  {
    label: 'Directory',
    pages: [
      { href: '/listings', label: 'Listings', permission: 'listing.view' },
      {
        href: '/responsibilities',
        label: 'Responsibilities',
        permission: 'listing.view',
      },
      { href: '/imports', label: 'Imports', permission: 'data.import' },
      { href: '/sources', label: 'Sources', permission: 'listing.view' },
      { href: '/places', label: 'Places', permission: 'taxonomy.edit' },
      { href: '/categories', label: 'Categories', permission: 'taxonomy.edit' },
      { href: '/skills', label: 'Skills', permission: 'taxonomy.edit' },
    ],
  },
  {
    label: 'People',
    pages: [
      { href: '/accounts', label: 'Accounts', permission: 'user.view' },
      { href: '/risk', label: 'Risk and limits', permission: 'fraud.view' },
      { href: '/consents', label: 'Consents', permission: 'privacy.manage' },
      {
        href: '/communities',
        label: 'Communities',
        permission: 'community.manage',
      },
    ],
  },
  {
    label: 'Content',
    pages: [
      { href: '/pages', label: 'Help pages', permission: 'content.edit' },
      { href: '/policies', label: 'Policies', permission: 'content.edit' },
      {
        href: '/templates',
        label: 'Message templates',
        permission: 'notification.manage',
      },
    ],
  },
  {
    label: 'Business',
    pages: [
      { href: '/analytics', label: 'Usage', permission: 'analytics.view' },
      { href: '/plans', label: 'Plans', permission: 'billing.view' },
      {
        href: '/subscriptions',
        label: 'Subscriptions',
        permission: 'billing.view',
      },
    ],
  },
  {
    label: 'System',
    pages: [
      {
        href: '/administrators',
        label: 'Administrators',
        permission: 'rbac.manage',
      },
      { href: '/roles', label: 'Roles', permission: 'rbac.manage' },
      { href: '/audit', label: 'Audit log', permission: 'audit.view' },
    ],
  },
];

export default async function PortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const me = await currentAdmin();
  const groups = GROUPS.map(({ label, pages }) => ({
    label,
    pages: pages
      .filter((p) => me.permissions.includes(p.permission))
      .map(({ href, label }) => ({ href, label })),
  })).filter((g) => g.pages.length);
  return (
    <div className="portal">
      <header className="side">
        <p className="brand">Digital Directory</p>
        <Nav groups={groups} />
        <form action={signOut}>
          <span>{me.fullName}</span>
          <button>Sign out</button>
        </form>
      </header>
      <main>{children}</main>
    </div>
  );
}
