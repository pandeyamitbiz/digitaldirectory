'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="narrow">
      <h1>This page did not load</h1>
      <p>
        The server did not answer as expected, or your role does not allow this
        page. Nothing was changed.
      </p>
      <button onClick={reset}>Try again</button> <a href="/">Go to the start</a>
    </main>
  );
}
