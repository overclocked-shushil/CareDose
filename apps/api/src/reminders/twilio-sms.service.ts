import { Injectable } from '@nestjs/common';

export interface SmsSendResult {
  sent: boolean;
  skipped?: boolean;
  messageSid?: string;
  error?: string;
}

@Injectable()
export class TwilioSmsService {
  isConfigured(): boolean {
    if (process.env.TWILIO_ENABLED === 'false') {
      return false;
    }
    return Boolean(
      process.env.TWILIO_ACCOUNT_SID?.trim() &&
        process.env.TWILIO_AUTH_TOKEN?.trim() &&
        process.env.TWILIO_MESSAGING_SERVICE_SID?.trim(),
    );
  }

  async sendSms(toMobile: string, body: string): Promise<SmsSendResult> {
    if (!this.isConfigured()) {
      return {
        sent: false,
        skipped: true,
        error: 'Twilio Messaging Service credentials are not configured',
      };
    }

    const accountSid = process.env.TWILIO_ACCOUNT_SID!.trim();
    const authToken = process.env.TWILIO_AUTH_TOKEN!.trim();
    const messagingServiceSid = process.env.TWILIO_MESSAGING_SERVICE_SID!.trim();

    const normalizedTo = toMobile.trim();
    if (!normalizedTo) {
      return {
        sent: false,
        skipped: true,
        error: 'Recipient mobile number is empty',
      };
    }

    const url = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`;
    const authHeader = `Basic ${Buffer.from(`${accountSid}:${authToken}`, 'utf8').toString('base64')}`;
    const form = new URLSearchParams({
      MessagingServiceSid: messagingServiceSid,
      To: normalizedTo,
      Body: body,
    });

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: authHeader,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
        signal: AbortSignal.timeout(10_000),
      });

      const data = (await res.json().catch(() => ({}))) as {
        sid?: string;
        message?: string;
        code?: number;
      };

      if (!res.ok || !data.sid) {
        return {
          sent: false,
          error: data.message || `Twilio HTTP ${res.status}`,
        };
      }

      return {
        sent: true,
        messageSid: data.sid,
      };
    } catch (err) {
      return {
        sent: false,
        error: err instanceof Error ? err.message : 'Twilio request failed',
      };
    }
  }
}
