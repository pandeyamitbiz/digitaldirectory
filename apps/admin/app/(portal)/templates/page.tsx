import type { Metadata } from 'next';
import Link from 'next/link';
import { Switch, Table } from '@/components/ui';
import { api } from '@/lib/api';
import type { Page, Template } from '@/lib/types';
import { LANGUAGES, MESSAGE_CHANNELS, word } from '@/lib/words';

export const metadata: Metadata = { title: 'Message templates' };

export default async function Templates() {
  const { items } = await api<Page<Template>>('/admin/notification-templates');
  return (
    <>
      <div className="head">
        <h1>Message templates</h1>
        <Link className="button" href="/templates/edit">
          Add a template
        </Link>
      </div>
      <p>The texts are ready to edit. Nothing is sent to anyone yet.</p>
      <Table
        head={['Message', 'Sent as', 'Language', 'Text', 'State']}
        empty="No template yet."
      >
        {items.map((t) => (
          <tr key={t.id}>
            <td>
              <Link href={`/templates/edit?id=${t.id}`}>{word({}, t.key)}</Link>
            </td>
            <td>{MESSAGE_CHANNELS[t.channel]}</td>
            <td>{LANGUAGES[t.locale]}</td>
            <td lang={t.locale}>
              {t.title ? <strong>{t.title} </strong> : null}
              {t.body}
            </td>
            <td>
              <Switch on={t.isActive} />
            </td>
          </tr>
        ))}
      </Table>
    </>
  );
}
