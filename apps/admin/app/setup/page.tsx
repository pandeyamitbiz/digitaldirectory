import type { Metadata } from 'next';
import Link from 'next/link';
import { SetupForm } from '@/components/sign-in-forms';

export const metadata: Metadata = { title: 'Set up your account' };

export default function Setup() {
  return (
    <main className="narrow">
      <h1>Set up your account</h1>
      <p>
        You need the setup code from your invitation and an authenticator app on
        your phone.
      </p>
      <SetupForm />
      <p>
        <Link href="/sign-in">Back to sign in</Link>
      </p>
    </main>
  );
}
