import { randomUUID } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { DEV_SIGN_IN_CODE } from '../src/config.js';
import { AdminClient, type Call, type Person } from './admin-client.js';
import type { Harness } from './harness.js';

export const NOTICE_VERSION = '1.0';

export interface Member extends Person {
  phone: string;
  refreshToken: string;
}

// Test files share one database, so each starts at its own number and address.
const file =
  readdirSync(import.meta.dirname)
    .toSorted()
    .indexOf(basename(expect.getState().testPath ?? '')) + 1;
let lastPhone = 7_000_000_000 + file * 10_000;
let lastAddress = 0;
export const newPhone = () => `+91${++lastPhone}`;
/** Another client address each time, because codes are limited for each address. */
export const newAddress = () => ({
  'X-Forwarded-For': `10.${file}.${++lastAddress >> 8}.${lastAddress & 255}`,
});

/** Calls the public API as signed-in people. Every answer is checked against openapi.yaml. */
export class UserClient extends AdminClient {
  constructor(private readonly server: Harness) {
    super(server);
  }

  async notice() {
    await this.server.prisma.policyDocument.createMany({
      data: ['en', 'hi'].map((locale) => ({
        key: 'privacy-notice',
        version: NOTICE_VERSION,
        locale,
        body: `Test notice ${locale}`,
        effectiveAt: new Date(Date.now() - 1000),
      })),
      skipDuplicates: true,
    });
    // Other test files publish notices too. This one must be the newest.
    await this.setNotice(new Date(Date.now() - 2000));
    await this.server.prisma.policyDocument.updateMany({
      where: { key: 'privacy-notice', version: NOTICE_VERSION },
      data: { effectiveAt: new Date(Date.now() - 1000) },
    });
  }

  /** Accounts are open only while a privacy notice is in force. */
  setNotice(effectiveAt: Date) {
    return this.server.prisma.policyDocument.updateMany({
      where: { key: 'privacy-notice' },
      data: { effectiveAt },
    });
  }

  async code(phone: string, purpose = 'LOGIN', o: Call = {}) {
    return this.call(undefined, 'post', '/auth/otp/request', {
      body: { phone, purpose },
      headers: newAddress(),
      ...o,
    });
  }

  async signInUser(phone = newPhone()): Promise<Member> {
    const { challengeId } = await this.code(phone);
    const pair = await this.call(undefined, 'post', '/auth/otp/verify', {
      body: { challengeId, code: DEV_SIGN_IN_CODE, platform: 'android' },
      headers: newAddress(),
    });
    const { accessToken: token, refreshToken } = pair;
    const { id } = await this.call(token, 'get', '/account');
    return {
      id,
      phone,
      token,
      refreshToken,
      call: (method, path, options) => this.call(token, method, path, options),
    };
  }

  /** An adult with a profile that nobody can find yet. */
  async member(displayName: string, type = 'PERSONAL', more: object = {}) {
    const member = await this.signInUser();
    await member.call('patch', '/account', { body: { adultDeclared: true } });
    const profile = await member.call('patch', '/profiles/me', {
      query: { type },
      body: { displayName, ...more },
    });
    return { ...member, profileId: profile.id as string, type };
  }

  /** A profile that everyone with an account can find. */
  async listed(
    displayName: string,
    more: object = {},
    fields: string[] = ['PROFESSION', 'SKILLS', 'LOCATION'],
  ) {
    const member = await this.member(displayName, 'PROFESSIONAL', more);
    await this.show(member, fields);
    return member;
  }

  show(
    member: Person & { type: string },
    fields: string[],
    more: object = {},
    options: Call = {},
  ) {
    return member.call('patch', '/profiles/me/visibility', {
      body: {
        type: member.type,
        isDiscoverable: true,
        fields: ['DISPLAY_NAME', ...fields].map((field) => ({
          field,
          visibility: 'DISCOVERABLE',
        })),
        policyVersion: NOTICE_VERSION,
        ...more,
      },
      ...options,
    });
  }

  ask(from: Person, targetEntityId: string, o: Call & { key?: string } = {}) {
    const { body, key = randomUUID(), ...rest } = o;
    return from.call('post', '/contact-requests', {
      body: {
        targetEntityId,
        purpose: 'HIRE_SERVICE',
        ...(body as object | undefined),
      },
      headers: { 'Idempotency-Key': key },
      status: 201,
      ...rest,
    });
  }
}
