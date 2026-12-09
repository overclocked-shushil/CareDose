import { BadRequestException, HttpException } from '@nestjs/common';
import { normalizeIndianMobile, OtpTestService } from './otp-test.service';

describe('OtpTestService', () => {
  it('normalizes valid Indian mobile numbers with +91', () => {
    expect(normalizeIndianMobile('+919876543210')).toBe('+919876543210');
    expect(normalizeIndianMobile('9876543210')).toBe('+919876543210');
    expect(normalizeIndianMobile('+91 98765 43210')).toBe('+919876543210');
    expect(() => normalizeIndianMobile('12345')).toThrow(BadRequestException);
  });

  it('validates 6-digit OTP format before calling Supabase', async () => {
    const svc = new OtpTestService();
    await expect(svc.verifyTestOtp('super-admin-1', '+919876543210', '12ab')).rejects.toThrow(
      BadRequestException,
    );
  });

  it('enforces resend cooldown and rate limit without bypassing guards', async () => {
    const svc = new OtpTestService();
    const internal = svc as unknown as {
      lastSendByActorPhone: Map<string, number>;
      sendTimestampsByActor: Map<string, number[]>;
    };
    const now = 1_000_000;
    internal.lastSendByActorPhone.set('admin-1:+919876543210', now - 5_000);
    await expect(svc.sendTestOtp('admin-1', '+919876543210', now)).rejects.toThrow(HttpException);

    internal.lastSendByActorPhone.clear();
    internal.sendTimestampsByActor.set('admin-1', [now - 1000, now - 2000, now - 3000, now - 4000, now - 5000]);
    await expect(svc.sendTestOtp('admin-1', '+919876543210', now)).rejects.toThrow(HttpException);
  });
});
