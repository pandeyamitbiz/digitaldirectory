import type { Metadata } from 'next';
import Link from 'next/link';
import { SignInForm } from '@/components/sign-in-forms';
import type { SearchParams } from '@/components/table';

export const metadata: Metadata = { title: 'Sign in' };

export default async function SignIn({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const { expired } = await searchParams;
  return (
    <main className="narrow">
      <h1>Sign in to the admin portal</h1>
      {expired ? (
        <p className="message">
          Your session ended. Sessions close after 30 minutes without use.
        </p>
      ) : null}
      <SignInForm />
      <p>
        <Link href="/setup">I have a setup code</Link>
      </p>
    </main>
  );
}
