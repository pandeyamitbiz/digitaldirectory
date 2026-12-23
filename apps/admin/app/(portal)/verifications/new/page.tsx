import type { Metadata } from 'next';
import { ActionForm } from '@/components/action-form';
import { Picker } from '@/components/picker';
import { Choice } from '@/components/ui';
import { openVerification } from '@/lib/people-actions';
import { VERIFICATION_TYPES, only } from '@/lib/words';

export const metadata: Metadata = { title: 'Start a verification' };

const CHOICES = only(VERIFICATION_TYPES, 'BUSINESS', 'CREDENTIAL');

export default function NewVerification() {
  return (
    <>
      <h1>Start a verification</h1>
      <ActionForm action={openVerification}>
        <Picker
          name="entityId"
          label="Business or institution"
          what="business"
          required
        />
        <Choice label="Kind" name="type" words={CHOICES} value="BUSINESS" />
        <label>
          What the badge will say was checked
          <input
            name="scope"
            minLength={3}
            maxLength={300}
            required
            placeholder="Shop registration certificate"
          />
        </label>
        <button className="primary">Start</button>
      </ActionForm>
    </>
  );
}
