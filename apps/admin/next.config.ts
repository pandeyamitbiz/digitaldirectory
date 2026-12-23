import type { NextConfig } from 'next';

const development = process.env.NODE_ENV === 'development';

const policy = [
  "default-src 'self'",
  // Next.js starts its pages with small inline scripts. Only development needs eval.
  `script-src 'self' 'unsafe-inline'${development ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

const config: NextConfig = {
  poweredByHeader: false,
  // Only the container image needs the self-contained server.
  output: process.env.STANDALONE ? 'standalone' : undefined,
  // Import files are up to 15 MB.
  experimental: { serverActions: { bodySizeLimit: '16mb' } },
  headers: async () => [
    {
      source: '/:path*',
      headers: [
        { key: 'Content-Security-Policy', value: policy },
        { key: 'Referrer-Policy', value: 'same-origin' },
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ...(development
          ? []
          : [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }]),
      ],
    },
  ],
};

export default config;
