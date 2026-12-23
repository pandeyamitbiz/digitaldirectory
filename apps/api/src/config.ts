import 'dotenv/config';
import { z } from 'zod';

const schema = z.object({
  NODE_ENV: z
    .enum(['development', 'test', 'production'])
    .default('development'),
  PORT: z.coerce.number().int().default(3000),
  DATABASE_URL: z.string().min(1),
  /** Signs list cursors. */
  CURSOR_SECRET: z.string().min(32),
  /** Keys the lookup hash of contact channels. Changing it means re-importing every channel. */
  CHANNEL_HASH_KEY: z.string().min(32),
  /** Ed25519 private key, PKCS#8 DER in base64. The app holds the public half. */
  OFFLINE_SIGNING_KEY: z.string().min(1),
  /** AES-256 key in base64, for private values in the database. */
  FIELD_ENCRYPTION_KEY: z
    .string()
    .refine(
      (v) => Buffer.from(v, 'base64').length === 32,
      'Must be 32 bytes in base64',
    ),
  CORS_ORIGINS: z.string().default(''),
  /** Number of trusted proxies in front of the API, so rate limits see the real client address. */
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  RATE_LIMIT_PER_MINUTE: z.coerce.number().int().positive().default(120),
  /** Shared with the website's server, so limits count its visitors one by one. */
  WEB_CLIENT_KEY: z.union([z.literal(''), z.string().min(32)]).default(''),
  /** Signs access tokens and keys the hashes of sign-in codes. Needed once accounts are open. */
  ACCOUNT_SECRET: z.union([z.literal(''), z.string().min(32)]).default(''),
  /**
   * How sign-in codes are sent. "none" keeps accounts closed. "dev" sends nothing
   * and accepts DEV_SIGN_IN_CODE. A real provider is still to be chosen.
   */
  SMS_PROVIDER: z.enum(['none', 'dev']).default('none'),
  MINIMUM_APP_VERSION: z.string().default('1.0.0'),
  GRIEVANCE_CONTACT: z.string().default(''),
  /** Where the website is, for the QR codes of businesses. Without it the app shows none. */
  PUBLIC_WEB_URL: z
    .union([z.literal(''), z.url({ protocol: /^https?$/ })])
    .default(''),
});

export type AppEnv = z.infer<typeof schema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppEnv {
  const config = schema.parse(env);
  if (config.SMS_PROVIDER !== 'none' && !config.ACCOUNT_SECRET)
    throw new Error('ACCOUNT_SECRET is required when accounts are open');
  if (config.NODE_ENV === 'production') {
    // It lets anyone sign in as anyone.
    if (config.SMS_PROVIDER === 'dev')
      throw new Error('SMS_PROVIDER=dev is for local work only');
    // The values in .env.example are public. They must never reach production.
    for (const key of [
      'CURSOR_SECRET',
      'CHANNEL_HASH_KEY',
      'WEB_CLIENT_KEY',
      'ACCOUNT_SECRET',
    ] as const) {
      if (config[key].startsWith('dev-only'))
        throw new Error(`${key} still has its development value`);
    }
    if (config.OFFLINE_SIGNING_KEY === DEV_SIGNING_KEY) {
      throw new Error('OFFLINE_SIGNING_KEY still has its development value');
    }
    if (config.FIELD_ENCRYPTION_KEY === DEV_ENCRYPTION_KEY) {
      throw new Error('FIELD_ENCRYPTION_KEY still has its development value');
    }
    if (!config.GRIEVANCE_CONTACT)
      throw new Error('GRIEVANCE_CONTACT is required in production');
  }
  return config;
}

/** Published in .env.example for local work. Refused in production by loadConfig. */
export const DEV_SIGNING_KEY =
  'MC4CAQAwBQYDK2VwBCIEIP7rjryCkzKHlKUGJJNjpgba8wFBdvEUWbRSULsWOvEj';

export const DEV_ENCRYPTION_KEY =
  'hI4PEdLYk8o83FodFhb2x1ff9zrSf3rXi9oMicgkvZo=';

/** The code that always works with SMS_PROVIDER=dev. */
export const DEV_SIGN_IN_CODE = '123456';

export const CONFIG = Symbol('CONFIG');
