import type { NextRequest } from 'next/server';

/** Sends a visitor to the language their browser asks for first. */
export function GET(request: NextRequest) {
  const wanted = (request.headers.get('accept-language') ?? '')
    .split(',')
    .map((part) => part.trim().slice(0, 2).toLowerCase())
    .find((tag) => tag === 'hi' || tag === 'en');
  return new Response(null, {
    status: 307,
    headers: { Location: `/${wanted ?? 'en'}`, Vary: 'Accept-Language' },
  });
}
