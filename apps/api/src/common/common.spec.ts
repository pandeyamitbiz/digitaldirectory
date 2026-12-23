import { channelHash, normalizeChannel } from './channel.js';
import { CursorService } from './cursor.js';
import { parseLocale } from './locale.js';
import {
  hasContactPattern,
  hasLink,
  keywords,
  normalizeText,
  sanitizeQuery,
} from './text.js';
import { DEV_ENCRYPTION_KEY, DEV_SIGNING_KEY, loadConfig } from '../config.js';

describe('text', () => {
  it('normalizes case, punctuation and Hindi digits', () => {
    expect(normalizeText('  Street-Light,  WARD ५! ')).toBe(
      'street light ward 5',
    );
    expect(normalizeText('बिजली, नहीं?')).toBe('बिजली नहीं');
  });

  it('keeps every word when all of them are filler', () => {
    expect(keywords('who handles streetlight complaints')).toEqual([
      'streetlight',
    ]);
    expect(keywords('who is it')).toEqual(['it']);
    expect(keywords('who is')).toEqual(['who', 'is']);
  });

  it.each([
    ['98765 43210', true],
    ['(05452) 260-501', true],
    ['९८७६५४३२१०', true],
    ['a.b@c.in', true],
    ['1930', false],
    ['class 10 maths 2026', false],
    ['222001', false],
  ])('contact pattern in "%s": %s', (text, expected) =>
    expect(hasContactPattern(text)).toBe(expected),
  );

  it.each([
    ['see https://a.b/c', true],
    ['WWW.example', true],
    ['wa.me/raj', true],
    ['my-shop.co.in', true],
    ['B.Com and M.Com', false],
    ['raj@example.com', false],
    ['Tea.Come early', false],
  ])('sees a link in "%s": %s', (text, expected) =>
    expect(hasLink(text)).toBe(expected),
  );

  it('removes numbers and emails before a query is stored', () => {
    expect(sanitizeQuery('call 98765-43210 or x@y.in in ward 5')).toBe(
      'call [number] or [email] in ward 5',
    );
  });
});

describe('channels', () => {
  it.each([
    ['+91 5452 260 501', '05452-260501'],
    ['0091 98765 43210', '9876543210'],
    ['HTTPS://www.Example.gov.in/path?x=1', 'example.gov.in'],
    ['Office@Example.in ', 'office@example.in'],
    ['१९३०', '1930'],
  ])('%s equals %s', (a, b) =>
    expect(channelHash(a, 'k')).toBe(channelHash(b, 'k')),
  );

  it('does not confuse a lookalike site or a longer number', () => {
    expect(normalizeChannel('example.gov.in.evil.com')).not.toBe(
      normalizeChannel('example.gov.in'),
    );
    expect(normalizeChannel('example.gov.in@evil.com')).not.toBe(
      normalizeChannel('example.gov.in'),
    );
    expect(normalizeChannel('11930')).not.toBe(normalizeChannel('1930'));
  });
});

describe('cursor', () => {
  const cursors = new CursorService({ CURSOR_SECRET: 'secret' } as never);

  it('works for the same query until it expires', () => {
    const cursor = cursors.encode(20, { q: 'a' }, 0);
    expect(cursors.decode(cursor, { q: 'a' }, 1000)).toBe(20);
    expect(() => cursors.decode(cursor, { q: 'b' }, 1000)).toThrow();
    expect(() => cursors.decode(cursor, { q: 'a' }, 16 * 60 * 1000)).toThrow();
  });
});

it('picks the first supported language', () => {
  expect(parseLocale('hi-IN,en;q=0.8')).toBe('hi');
  expect(parseLocale('fr, hi')).toBe('hi');
  expect(parseLocale(undefined)).toBe('en');
});

describe('config', () => {
  const env = {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://x',
    CURSOR_SECRET: 'a'.repeat(32),
    CHANNEL_HASH_KEY: 'b'.repeat(32),
    OFFLINE_SIGNING_KEY: 'c',
    FIELD_ENCRYPTION_KEY: Buffer.alloc(32, 1).toString('base64'),
    GRIEVANCE_CONTACT: 'grievance@example.in',
  };

  it('refuses published development secrets in production', () => {
    expect(loadConfig(env).NODE_ENV).toBe('production');
    expect(() =>
      loadConfig({ ...env, OFFLINE_SIGNING_KEY: DEV_SIGNING_KEY }),
    ).toThrow('OFFLINE_SIGNING_KEY');
    expect(() =>
      loadConfig({ ...env, FIELD_ENCRYPTION_KEY: DEV_ENCRYPTION_KEY }),
    ).toThrow('FIELD_ENCRYPTION_KEY');
    expect(() =>
      loadConfig({
        ...env,
        CURSOR_SECRET: 'dev-only-cursor-secret-0123456789abcdef',
      }),
    ).toThrow('CURSOR_SECRET');
    expect(() => loadConfig({ ...env, GRIEVANCE_CONTACT: '' })).toThrow(
      'GRIEVANCE_CONTACT',
    );
  });
});
