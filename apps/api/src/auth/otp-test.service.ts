import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import { getSupabaseAnonClient } from './supabase-admin';

const RESEND_COOLDOWN_MS = 30_000;
const RATE_LIMIT_WINDOW_MS = 10 * 60_000;
const MAX_SENDS_PER_WINDOW = 5;
const MAX_VERIFIES_PER_WINDOW = 5;

export function normalizeIndianMobile(raw: string | undefined): string {
  const cleaned = (raw ?? '').replace(/[\s()-]/g, '').trim();
  if (/^\+91[6-9]\d{9}$/.test(cleaned)) {
    return cleaned;
  }
  if (/^91[6-9]\d{9}$/.test(cleaned)) {
    return `+${cleaned}`;
  }
  if (/^[6-9]\d{9}$/.test(cleaned)) {
    return `+91${cleaned}`;
  }
  throw new BadRequestException(
    'Enter a valid 10-digit Indian mobile number with +91 country code.',
  );
}

function maskMobile(e164: string): string {
  if (e164.length < 7) return '+91******';
  return `${e164.slice(0, 3)}******${e164.slice(-4)}`;
}

@Injectable()
export class OtpTestService {
  private readonly lastSendByActorPhone = new Map<string, number>();
  private readonly sendTimestampsByActor = new Map<string, number[]>();
  private readonly verifyTimestampsByActorPhone = new Map<string, number[]>();

  private pruneWindow(timestamps: number[], nowMs: number): number[] {
    return timestamps.filter((t) => nowMs - t < RATE_LIMIT_WINDOW_MS);
  }

  async sendTestOtp(
    actorUserId: string,
    rawMobile: string | undefined,
    nowMs = Date.now(),
  ): Promise<{
    status: 'sent';
    phoneMasked: string;
    cooldownSeconds: number;
    message: string;
  }> {
    const phone = normalizeIndianMobile(rawMobile);
    const actorPhoneKey = `${actorUserId}:${phone}`;

    const lastSent = this.lastSendByActorPhone.get(actorPhoneKey);
    if (lastSent !== undefined) {
      const elapsed = nowMs - lastSent;
      if (elapsed < RESEND_COOLDOWN_MS) {
        const retryAfter = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
        throw new HttpException(
          `Please wait ${retryAfter}s before resending a test OTP.`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }
    }

    const recentSends = this.pruneWindow(this.sendTimestampsByActor.get(actorUserId) ?? [], nowMs);
    if (recentSends.length >= MAX_SENDS_PER_WINDOW) {
      throw new HttpException(
        'OTP test rate limit exceeded. Please try again in a few minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const supabase = getSupabaseAnonClient();
    const { error } = await supabase.auth.signInWithOtp({ phone });

    if (error) {
      throw new BadRequestException(error.message || 'Failed to trigger authentication OTP.');
    }

    this.lastSendByActorPhone.set(actorPhoneKey, nowMs);
    recentSends.push(nowMs);
    this.sendTimestampsByActor.set(actorUserId, recentSends);

    return {
      status: 'sent',
      phoneMasked: maskMobile(phone),
      cooldownSeconds: RESEND_COOLDOWN_MS / 1000,
      message: `OTP sent to ${maskMobile(phone)} via authentication provider.`,
    };
  }

  async verifyTestOtp(
    actorUserId: string,
    rawMobile: string | undefined,
    rawOtp: string | undefined,
    nowMs = Date.now(),
  ): Promise<{
    status: 'verified' | 'expired' | 'failed';
    verified: boolean;
    message: string;
  }> {
    const phone = normalizeIndianMobile(rawMobile);
    const otp = (rawOtp ?? '').trim();
    if (!/^\d{6}$/.test(otp)) {
      throw new BadRequestException('Enter a valid 6-digit OTP.');
    }

    const actorPhoneKey = `${actorUserId}:${phone}`;
    const recentVerifies = this.pruneWindow(
      this.verifyTimestampsByActorPhone.get(actorPhoneKey) ?? [],
      nowMs,
    );
    if (recentVerifies.length >= MAX_VERIFIES_PER_WINDOW) {
      throw new HttpException(
        'Too many OTP verification attempts. Please wait before retrying.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recentVerifies.push(nowMs);
    this.verifyTimestampsByActorPhone.set(actorPhoneKey, recentVerifies);

    const supabase = getSupabaseAnonClient();
    const { data, error } = await supabase.auth.verifyOtp({
      phone,
      token: otp,
      type: 'sms',
    });

    if (error) {
      const msg = error.message || 'OTP verification failed.';
      if (/expired/i.test(msg)) {
        return {
          status: 'expired',
          verified: false,
          message: 'OTP has expired. Please request a new test OTP.',
        };
      }
      return {
        status: 'failed',
        verified: false,
        message: msg,
      };
    }

    if (!data?.user && !data?.session) {
      return {
        status: 'failed',
        verified: false,
        message: 'OTP verification did not return a valid authentication result.',
      };
    }

    return {
      status: 'verified',
      verified: true,
      message: 'OTP verified successfully through the authentication provider.',
    };
  }
}
