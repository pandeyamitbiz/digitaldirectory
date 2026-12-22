import type { Metadata } from 'next';
import { ActionForm } from '@/components/action-form';
import { Picker } from '@/components/picker';
import { Choice } from '@/components/ui';
import { openPrivacyRequest } from '@/lib/people-actions';
import { PRIVACY_TYPES } from '@/lib/words';

export const metadata: Metadata = { title: 'Enter a privacy request' };

export default function NewPrivacyRequest() {
  return (
    <>
      <h1>Enter a privacy request</h1>
      <p>For a request that came by letter, phone or email.</p>
      <ActionForm action={openPrivacyRequest}>
        <Choice
          label="What they want"
          name="type"
          words={PRIVACY_TYPES}
          empty="Choose one"
          required
        />
        <Picker
          name="userId"
          label="Account"
          hint="Leave empty if they have none"
          what="account"
        />
        <label>
          What they wrote or said
          <textarea
            name="details"
            rows={6}
            minLength={3}
            maxLength={2000}
            required
          />
        </label>
        <button className="primary">Save the request</button>
      </ActionForm>
    </>
  );
}
