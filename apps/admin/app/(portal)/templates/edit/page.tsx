import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/action-form';
import { pick, type SearchParams } from '@/components/table';
import { Check, Choice, DeleteForm } from '@/components/ui';
import { saveTemplate } from '@/lib/catalog-actions';
import { api } from '@/lib/api';
import type { Page, Template } from '@/lib/types';
import { LANGUAGES, MESSAGE_CHANNELS, word } from '@/lib/words';

export const metadata: Metadata = { title: 'Message template' };

export default async function EditTemplate({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { id } = pick(await searchParams, 'id');
  const { items } = await api<Page<Template>>('/admin/notification-templates');
  const template = items.find((t) => t.id === id);
  if (id && !template) notFound();
  return (
    <>
      <h1>{template ? word({}, template.key) : 'Add a message template'}</h1>
      <ActionForm action={saveTemplate} className="wide">
        {template ? (
          <>
            <input type="hidden" name="key" value={template.key} />
            <input type="hidden" name="channel" value={template.channel} />
            <input type="hidden" name="locale" value={template.locale} />
            <p>
              {MESSAGE_CHANNELS[template.channel]} in{' '}
              {LANGUAGES[template.locale]}
            </p>
          </>
        ) : (
          <div className="columns">
            <label>
              Name of the message <small>Small letters and _</small>
              <input
                name="key"
                pattern="[a-z][a-z0-9_]{2,60}"
                title="Small letters, digits and _"
                placeholder="contact_request_received"
                required
              />
            </label>
            <Choice
              label="Sent as"
              name="channel"
              words={MESSAGE_CHANNELS}
              value="PUSH"
            />
            <Choice
              label="Language"
              name="locale"
              words={LANGUAGES}
              value="en"
            />
          </div>
        )}
        <label>
          Title <small>For push messages and email</small>
          <input
            name="title"
            lang={template?.locale}
            defaultValue={template?.title}
            maxLength={200}
          />
        </label>
        <label>
          Text
          <textarea
            name="body"
            lang={template?.locale}
            rows={5}
            defaultValue={template?.body}
            maxLength={2000}
            required
          />
        </label>
        <label>
          DLT template number{' '}
          <small>Indian law asks for one on every SMS</small>
          <input
            name="dltTemplateId"
            inputMode="numeric"
            pattern="\d{10,25}"
            defaultValue={template?.dltTemplateId}
          />
        </label>
        <Check name="isActive" label="In use" on={template?.isActive ?? true} />
        <button className="primary">Save</button>
      </ActionForm>
      {template ? (
        <DeleteForm record="template" id={template.id}>
          This removes this text for good.
        </DeleteForm>
      ) : null}
    </>
  );
}
