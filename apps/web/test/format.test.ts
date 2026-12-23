import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  channelLink,
  date,
  day,
  hours,
  price,
  safePath,
  scriptJson,
  visitorAddress,
  webAddress,
} from '../lib/format.ts';

test('dates and days follow the calendar, not the server clock', () => {
  assert.match(date('en', '2026-12-22'), /22.*Dec.*2026/);
  assert.equal(day('en', 0), 'Sunday');
  assert.equal(day('hi', 1), 'सोमवार');
});

test('hours past midnight name the next day', () => {
  const night = { opensMinute: 480, closesMinute: 1500, isClosed: false };
  assert.match(hours('en', night), /^8:00.am – 1:00.am next day$/i);
  assert.match(hours('hi', night), /अगले दिन/);
  assert.equal(
    hours('en', { opensMinute: 0, closesMinute: 1440, isClosed: false }),
    'Open 24 hours',
  );
  assert.equal(hours('en', { isClosed: true }), 'Closed');
});

test('prices are in rupees', () => {
  assert.equal(price('en', { name: 'x', priceMinPaise: 15000 }), 'From ₹150');
  assert.equal(price('en', { name: 'x' }), undefined);
});

test('only safe links leave a record', () => {
  assert.equal(webAddress('javascript:alert(1)'), undefined);
  assert.equal(webAddress('example.test/a'), 'https://example.test/a');
  const link = (kind: 'PHONE' | 'WHATSAPP' | 'EMAIL', value: string) =>
    channelLink({ id: '1', kind, value });
  assert.equal(link('PHONE', '00000 00111'), 'tel:0000000111');
  assert.equal(link('PHONE', 'call us'), undefined);
  assert.equal(link('WHATSAPP', '98765 00000'), 'https://wa.me/919876500000');
  assert.equal(link('EMAIL', 'a@b.test?cc=x'), 'mailto:a@b.test%3Fcc%3Dx');
});

test('the visitor is the address the last trusted proxy saw', () => {
  assert.equal(visitorAddress('6.6.6.6, 203.0.113.9', 1), '203.0.113.9');
  assert.equal(
    visitorAddress('6.6.6.6, 203.0.113.9, 10.0.0.1', 2),
    '203.0.113.9',
  );
  assert.equal(visitorAddress(null, 1), undefined);
});

test('a return path stays on this site', () => {
  assert.equal(safePath('hi', '/hi/search?q=a'), '/hi/search?q=a');
  for (const bad of [
    '//evil.test',
    '/en//evil.test',
    'https://evil.test',
    '/\\evil.test',
    null,
  ])
    assert.equal(safePath('hi', bad), '/hi');
});

test('structured data cannot close its script element', () => {
  assert.ok(!scriptJson({ name: '</script>' }).includes('<'));
});
