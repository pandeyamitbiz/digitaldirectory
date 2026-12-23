import type { Metadata } from 'next';
import { ActionForm } from '@/components/action-form';
import { Choice } from '@/components/ui';
import { addPolicy } from '@/lib/catalog-actions';
import { LANGUAGES, POLICIES } from '@/lib/words';

export const metadata: Metadata = { title: 'Add a policy version' };

export default function NewPolicy() {
  return (
    <>
      <h1>Add a policy version</h1>
      <p>
        Have a lawyer read the text first. Add both languages with the same
        version number.
      </p>
      <ActionForm action={addPolicy} className="wide">
        <div className="columns">
          <Choice
            label="Policy"
            name="key"
            words={POLICIES}
            value="privacy-notice"
          />
          <Choice label="Language" name="locale" words={LANGUAGES} value="en" />
          <label>
            Version
            <input
              name="version"
              pattern="\d+(\.\d+){0,2}"
              title="A number such as 1.2"
              placeholder="1.0"
              required
            />
          </label>
          <label>
            In effect from
            <input name="effectiveOn" type="date" required />
          </label>
        </div>
        <label>
          Text
          <textarea name="body" rows={18} maxLength={50000} required />
        </label>
        <button className="primary">Add this version</button>
      </ActionForm>
    </>
  );
}
