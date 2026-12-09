'use client';

import { useEffect, useState } from 'react';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  FormField,
  Input,
} from '@caredose/ui';
import { createBrowserSupabaseClient } from '@/lib/supabase/client';
import { CheckCircle2, KeyRound, Send, ShieldAlert } from 'lucide-react';

function getApiBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001').replace(/\/+$/, '');
}

async function getAccessToken(): Promise<string | null> {
  const supabase = createBrowserSupabaseClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();
  return session?.access_token ?? null;
}

type OtpDeliveryStatus = 'idle' | 'sent' | 'verified' | 'expired' | 'failed';

export function PlatformOtpDeliveryTestCard() {
  const [mobileDigits, setMobileDigits] = useState('');
  const [otp, setOtp] = useState('');
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);
  const [status, setStatus] = useState<OtpDeliveryStatus>('idle');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [otpRequestedForPhone, setOtpRequestedForPhone] = useState<string | null>(null);

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = setInterval(() => {
      setCooldownSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldownSeconds]);

  const normalizedPhone = `+91${mobileDigits.replace(/\D/g, '')}`;

  const handleSendOtp = async () => {
    const digits = mobileDigits.replace(/\D/g, '');
    if (!/^[6-9]\d{9}$/.test(digits)) {
      setStatus('failed');
      setFeedback('Enter a valid 10-digit Indian mobile number after +91.');
      return;
    }

    setSending(true);
    setFeedback(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        throw new Error('Super Admin authentication session is required.');
      }

      const res = await fetch(`${getApiBaseUrl()}/api/auth/otp-test/send`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mobileNumber: `+91${digits}` }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        status?: string;
        cooldownSeconds?: number;
        message?: string;
      };

      if (!res.ok) {
        throw new Error(json.message || `Failed to send test OTP (${res.status})`);
      }

      setOtp('');
      setOtpRequestedForPhone(`+91${digits}`);
      setStatus('sent');
      setFeedback(json.message || 'OTP sent via authentication provider.');
      setCooldownSeconds(json.cooldownSeconds ?? 30);
    } catch (err) {
      setStatus('failed');
      setFeedback(err instanceof Error ? err.message : 'Failed to send test OTP.');
    } finally {
      setSending(false);
    }
  };

  const handleVerifyOtp = async () => {
    const cleanedOtp = otp.replace(/\D/g, '');
    if (!/^\d{6}$/.test(cleanedOtp)) {
      setStatus('failed');
      setFeedback('Enter the 6-digit OTP received on the mobile number.');
      return;
    }

    setVerifying(true);
    setFeedback(null);
    try {
      const token = await getAccessToken();
      if (!token) {
        throw new Error('Super Admin authentication session is required.');
      }

      const targetPhone = otpRequestedForPhone ?? normalizedPhone;
      const res = await fetch(`${getApiBaseUrl()}/api/auth/otp-test/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ mobileNumber: targetPhone, otp: cleanedOtp }),
      });

      const json = (await res.json().catch(() => ({}))) as {
        status?: 'verified' | 'expired' | 'failed';
        verified?: boolean;
        message?: string;
      };

      if (!res.ok) {
        throw new Error(json.message || `OTP verification failed (${res.status})`);
      }

      const nextStatus: OtpDeliveryStatus = json.status ?? (json.verified ? 'verified' : 'failed');
      setStatus(nextStatus);
      setFeedback(
        json.message ||
          (nextStatus === 'verified'
            ? 'OTP verified.'
            : nextStatus === 'expired'
              ? 'OTP expired.'
              : 'OTP verification failed.'),
      );
    } catch (err) {
      setStatus('failed');
      setFeedback(err instanceof Error ? err.message : 'OTP verification failed.');
    } finally {
      setVerifying(false);
    }
  };

  const statusBadge =
    status === 'verified' ? (
      <Badge variant="success">OTP verified</Badge>
    ) : status === 'sent' ? (
      <Badge variant="primary">OTP sent</Badge>
    ) : status === 'expired' ? (
      <Badge variant="warning">Expired</Badge>
    ) : status === 'failed' ? (
      <Badge variant="error">Failed</Badge>
    ) : null;

  return (
    <Card variant="elevated">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <KeyRound className="w-4 h-4 text-primary" aria-hidden />
            OTP Delivery Test
          </CardTitle>
          {statusBadge}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-xs text-on-surface-variant">
          Verify live SMS OTP delivery and verification through the configured Supabase / Twilio
          authentication provider.
        </p>

        <FormField id="otp-test-mobile" label="Test Mobile Number (India +91)" required>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center justify-center rounded-md border border-outline bg-surface-container px-2.5 py-2 text-xs font-mono text-on-surface">
              +91
            </span>
            <Input
              id="otp-test-mobile"
              type="tel"
              inputMode="numeric"
              maxLength={10}
              disabled={sending}
              value={mobileDigits}
              onChange={(e) => setMobileDigits(e.target.value.replace(/\D/g, '').slice(0, 10))}
              placeholder="9876543210"
              className="font-mono"
            />
          </div>
        </FormField>

        <Button
          variant="primary"
          size="compact"
          disabled={sending || cooldownSeconds > 0}
          onClick={() => void handleSendOtp()}
          leadingIcon={<Send className="w-3.5 h-3.5" />}
        >
          {sending
            ? 'Sending OTP...'
            : cooldownSeconds > 0
              ? `Resend in ${cooldownSeconds}s`
              : 'Send Test OTP'}
        </Button>

        {(status === 'sent' || otpRequestedForPhone) && (
          <div className="pt-2 border-t border-outline-variant/60 space-y-2.5">
            <FormField id="otp-test-code" label="6-Digit OTP" required>
              <Input
                id="otp-test-code"
                type="text"
                inputMode="numeric"
                maxLength={6}
                disabled={verifying}
                value={otp}
                onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="font-mono tracking-widest"
              />
            </FormField>
            <Button
              variant="secondary"
              size="compact"
              disabled={verifying}
              onClick={() => void handleVerifyOtp()}
              leadingIcon={<CheckCircle2 className="w-3.5 h-3.5" />}
            >
              {verifying ? 'Verifying...' : 'Verify OTP'}
            </Button>
          </div>
        )}

        {feedback && (
          <div
            role={status === 'failed' || status === 'expired' ? 'alert' : 'status'}
            className={`rounded-md border px-3 py-2 text-xs flex items-start gap-2 ${
              status === 'verified'
                ? 'border-success/30 bg-success/10 text-on-surface'
                : status === 'sent'
                  ? 'border-primary/30 bg-primary/10 text-on-surface'
                  : status === 'expired'
                    ? 'border-warning/30 bg-warning/10 text-on-surface'
                    : 'border-error/30 bg-error/10 text-error'
            }`}
          >
            {status === 'failed' || status === 'expired' ? (
              <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-success" aria-hidden />
            )}
            <span>{feedback}</span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
