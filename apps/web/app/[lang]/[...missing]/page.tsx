import { notFound } from 'next/navigation';

/** Any other address in a known language gets the 404 page of that language. */
export default function Missing() {
  notFound();
}
