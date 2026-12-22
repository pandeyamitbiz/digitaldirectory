import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ActionForm } from '@/components/action-form';
import { pick, type SearchParams } from '@/components/table';
import { Check, Choice, DeleteForm } from '@/components/ui';
import { savePage } from '@/lib/catalog-actions';
import { findPage } from '@/lib/pages';
import { LANGUAGES } from '@/lib/words';

export const metadata: Metadata = { title: 'Help page' };

export default async function EditPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { slug, locale } = pick(await searchParams, 'slug', 'locale');
  const page = slug && locale ? await findPage(slug, locale) : undefined;
  if (slug && !page) notFound();
  return (
    <>
      <h1>{page?.title ?? 'Add a help page'}</h1>
      <ActionForm action={savePage} className="wide">
        {page ? (
          <>
            <input type="hidden" name="slug" value={page.slug} />
            <input type="hidden" name="locale" value={page.locale} />
            <p>
              {LANGUAGES[page.locale]}, link name <code>{page.slug}</code>
            </p>
          </>
        ) : (
          <div className="columns">
            <label>
              Link name <small>The same for both languages</small>
              <input
                name="slug"
                pattern="[a-z0-9]+(-[a-z0-9]+)*"
                title="Small letters, digits and -"
                maxLength={80}
                placeholder="how-to-correct-a-listing"
                required
              />
            </label>
            <Choice
              label="Language"
              name="locale"
              words={LANGUAGES}
              value="en"
            />
          </div>
        )}
        <label>
          Title
          <input
            name="title"
            lang={page?.locale}
            defaultValue={page?.title}
            minLength={2}
            maxLength={200}
            required
          />
        </label>
        <label>
          Text
          <textarea
            name="body"
            lang={page?.locale}
            rows={16}
            defaultValue={page?.body}
            maxLength={50000}
            required
          />
        </label>
        <Check
          name="isPublished"
          label="Ready to be shown"
          on={page?.isPublished}
        />
        <button className="primary">Save</button>
      </ActionForm>
      {page ? (
        <DeleteForm record="page" id={page.slug} locale={page.locale}>
          This removes the {LANGUAGES[page.locale]} text of this page for good.
        </DeleteForm>
      ) : null}
    </>
  );
}
