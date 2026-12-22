import Link from 'next/link';
import type { ReactNode } from 'react';
import { signOut } from '@/lib/actions';
import { currentAdmin } from '@/lib/api';

const PAGES = [
  { href: '/', label: 'Overview', permission: 'dashboard.view' },
  { href: '/listings', label: 'Listings', permission: 'listing.view' },
  {
    href: '/responsibilities',
    label: 'Responsibilities',
    permission: 'listing.view',
  },
  { href: '/imports', label: 'Imports', permission: 'data.import' },
  { href: '/sources', label: 'Sources', permission: 'listing.view' },
  { href: '/audit', label: 'Audit log', permission: 'audit.view' },
];

export default async function PortalLayout({
  children,
}: {
  children: ReactNode;
}) {
  const me = await currentAdmin();
  return (
    <>
      <header className="top">
        <nav
          aria-label="Main"
          style={{ display: 'flex', flexWrap: 'wrap', gap: '0 24px' }}
        >
          {PAGES.filter((p) => me.permissions.includes(p.permission)).map(
            (p) => (
              <Link key={p.href} href={p.href}>
                {p.label}
              </Link>
            ),
          )}
        </nav>
        <form action={signOut}>
          <span>{me.fullName}</span>
          <button>Sign out</button>
        </form>
      </header>
      <main>{children}</main>
    </>
  );
}
