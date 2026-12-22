import type { Metadata } from 'next';
import { ActionForm } from '@/components/action-form';
import { SubjectFields } from '@/components/subject-fields';
import { Choice } from '@/components/ui';
import { openCase } from '@/lib/people-actions';
import { currentAdmin } from '@/lib/api';
import { REPORT_REASONS, SEVERITIES } from '@/lib/words';

export const metadata: Metadata = { title: 'Open a case' };

export default async function NewCase() {
  const me = await currentAdmin();
  return (
    <>
      <h1>Open a case</h1>
      <p>For a complaint that came by phone, letter or email.</p>
      <ActionForm action={openCase}>
        <SubjectFields accounts={me.permissions.includes('user.view')} />
        <Choice
          label="Reported for"
          name="reason"
          words={REPORT_REASONS}
          empty="Choose one"
          required
        />
        <Choice
          label="How serious"
          name="severity"
          words={SEVERITIES}
          value="MEDIUM"
        />
        <label>
          What was reported
          <textarea
            name="details"
            rows={5}
            minLength={3}
            maxLength={1000}
            required
          />
        </label>
        <button className="primary">Open the case</button>
      </ActionForm>
    </>
  );
}
