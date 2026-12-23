import { randomInt } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { decryptField, encryptField } from '../admin/secrets.js';
import { channelHash } from '../common/channel.js';
import { Problem, tryAfter } from '../common/problem.js';
import { CONFIG, type AppEnv, DEV_SIGN_IN_CODE } from '../config.js';
import type { OtpPurpose } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { keyedHash, sameText } from './tokens.js';

const HOUR = 60 * 60 * 1000;
const CODE_LIFETIME = 5 * 60 * 1000;
const RESEND_SECONDS = 60;
const MAX_ATTEMPTS = 5;
const PER_NUMBER = 3;
const PER_ADDRESS = 10;

/** One-time codes by text message. */
@Injectable()
export class SignInCodeService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONFIG) private readonly config: AppEnv,
  ) {}

  /** The answer is the same for a number with an account, without one, or with a closed one. */
  async request(phone: string, purpose: OtpPurpose, address: string) {
    if (this.config.SMS_PROVIDER === 'none')
      throw new Problem(403, 'ACCOUNTS_CLOSED', 'Accounts are not open yet');
    const phoneHash = channelHash(phone, this.config.CHANNEL_HASH_KEY);
    const ipHash = this.hash('address', address);
    await this.checkLimit({ phoneHash }, PER_NUMBER);
    await this.checkLimit({ ipHash }, PER_ADDRESS);

    const code =
      this.config.SMS_PROVIDER === 'dev'
        ? DEV_SIGN_IN_CODE
        : String(randomInt(1_000_000)).padStart(6, '0');
    const challenge = await this.prisma.otpChallenge.create({
      data: {
        phoneHash,
        phoneCiphertext: encryptField(phone, this.config.FIELD_ENCRYPTION_KEY),
        codeHash: this.hash('code', `${phoneHash}|${code}`),
        purpose,
        ipHash,
        expiresAt: new Date(Date.now() + CODE_LIFETIME),
      },
    });
    // The text message goes out here once a provider is chosen. "dev" sends nothing.
    return {
      challengeId: challenge.id,
      expiresAt: challenge.expiresAt.toISOString(),
      resendAfterSeconds: RESEND_SECONDS,
    };
  }

  /** Uses up the code and returns the number it was sent to. */
  async confirm(challengeId: string, code: string, purpose: OtpPurpose) {
    // Counts the try before looking at the code, so parallel guesses all count.
    const [challenge] = await this.prisma.otpChallenge.updateManyAndReturn({
      where: {
        id: challengeId,
        purpose,
        consumedAt: null,
        expiresAt: { gt: new Date() },
        attempts: { lt: MAX_ATTEMPTS },
      },
      data: { attempts: { increment: 1 } },
    });
    if (!challenge) throw new Problem(400, 'OTP_EXPIRED', 'Ask for a new code');
    if (
      !sameText(
        challenge.codeHash,
        this.hash('code', `${challenge.phoneHash}|${code}`),
      )
    )
      throw new Problem(400, 'OTP_INVALID', 'The code is wrong');
    const { count } = await this.prisma.otpChallenge.updateMany({
      where: { id: challengeId, consumedAt: null },
      data: { consumedAt: new Date() },
    });
    if (!count) throw new Problem(400, 'OTP_EXPIRED', 'Ask for a new code');
    return {
      phoneHash: challenge.phoneHash,
      phone: decryptField(
        challenge.phoneCiphertext,
        this.config.FIELD_ENCRYPTION_KEY,
      ),
    };
  }

  private async checkLimit(
    who: { phoneHash: string } | { ipHash: string },
    limit: number,
  ) {
    const recent = await this.prisma.otpChallenge.findMany({
      where: { ...who, createdAt: { gt: new Date(Date.now() - HOUR) } },
      orderBy: { createdAt: 'desc' },
      select: { createdAt: true },
      take: limit,
    });
    if (recent.length >= limit)
      throw tryAfter(
        'RATE_LIMITED',
        'Too many codes. Wait and try again.',
        new Date(recent[limit - 1]!.createdAt.getTime() + HOUR),
      );
  }

  private hash = (label: string, value: string) =>
    keyedHash(this.config.ACCOUNT_SECRET, label, value);
}
