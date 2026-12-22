import { createHmac } from 'node:crypto';
import { latinDigits } from './text.js';

/**
 * One spelling for each phone number, email address or website, so
 * "+91 5452 260 501" and "05452-260501" match.
 */
export function normalizeChannel(value: string): string {
  const v = latinDigits(value.normalize('NFKC')).trim().toLowerCase();
  if (v.includes('@') && !v.includes('/')) return `email:${v}`;
  if (/[a-z]/.test(v)) {
    try {
      const url = new URL(v.includes('://') ? v : `https://${v}`);
      return `web:${url.hostname.replace(/^www\./, '')}`;
    } catch {
      return `text:${v}`;
    }
  }
  let digits = v.replace(/\D/g, '');
  if (digits.length > 10) digits = digits.replace(/^(?:0?0?91)(?=\d{10}$)/, '');
  return `phone:${digits.replace(/^0(?=\d{10}$)/, '')}`;
}

export function channelHash(value: string, key: string): string {
  return createHmac('sha256', key)
    .update(normalizeChannel(value))
    .digest('hex');
}
