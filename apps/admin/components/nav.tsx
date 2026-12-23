'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';

export interface NavGroup {
  label?: string;
  pages: { href: string; label: string }[];
}

/** The side menu. On a narrow screen it opens from a button. */
export function Nav({ groups }: { groups: NavGroup[] }) {
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string>();
  // Going to another page closes it.
  const open = openOn === path;
  const isHere = (href: string) =>
    href === '/' ? path === '/' : path === href || path.startsWith(`${href}/`);
  return (
    <>
      <button
        className="menu"
        type="button"
        aria-expanded={open}
        aria-controls="menu"
        onClick={() => setOpenOn(open ? undefined : path)}
      >
        Menu
      </button>
      <nav id="menu" aria-label="Main" className={open ? 'open' : undefined}>
        {groups.map((g) => (
          <div key={g.label ?? 'top'}>
            {g.label ? <p>{g.label}</p> : null}
            {g.pages.map((p) => (
              <Link
                key={p.href}
                href={p.href}
                aria-current={isHere(p.href) ? 'page' : undefined}
              >
                {p.label}
              </Link>
            ))}
          </div>
        ))}
      </nav>
    </>
  );
}
