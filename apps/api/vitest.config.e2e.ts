import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['test/**/*.e2e-spec.ts'],
    globalSetup: ['./test/database.ts'],
    // The files share one database, and publishing in one would show up in another.
    fileParallelism: false,
    env: testEnv(),
  },
});

function testEnv() {
  return {
    NODE_ENV: 'test',
    DATABASE_URL: process.env.TEST_DATABASE_URL ?? 'postgresql://dd:dd@localhost:5432/dd_test',
    CURSOR_SECRET: 'test-cursor-secret-0123456789abcdefghij',
    CHANNEL_HASH_KEY: 'test-channel-hash-key-0123456789abcdefg',
    FIELD_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString('base64'),
    ACCOUNT_SECRET: 'test-account-secret-0123456789abcdefghi',
    SMS_PROVIDER: 'dev',
    RATE_LIMIT_PER_MINUTE: '100000',
  };
}
