import { computeWindowBoundsIso, MEDICATION_DUE_SMS_BODY } from './medication-reminder.service';
import { TwilioSmsService } from './twilio-sms.service';

describe('Medication Time Windows & Twilio SMS Reminders', () => {
  it('computes same-day IST window bounds correctly', () => {
    const bounds = computeWindowBoundsIso('2026-12-10', '08:00:00', '09:00:00');
    expect(bounds.isOvernight).toBe(false);
    expect(bounds.windowStartIso).toBe('2026-12-10T08:00:00+05:30');
    expect(bounds.windowEndIso).toBe('2026-12-10T09:00:00+05:30');
  });

  it('computes overnight cross-midnight IST window bounds correctly', () => {
    const bounds = computeWindowBoundsIso('2026-12-10', '23:30:00', '00:30:00');
    expect(bounds.isOvernight).toBe(true);
    expect(bounds.windowStartIso).toBe('2026-12-10T23:30:00+05:30');
    expect(bounds.windowEndIso).toBe('2026-12-11T00:30:00+05:30');
  });

  it('skips SMS cleanly when Twilio credentials are not configured', async () => {
    const prevSid = process.env.TWILIO_ACCOUNT_SID;
    delete process.env.TWILIO_ACCOUNT_SID;
    const twilio = new TwilioSmsService();
    expect(twilio.isConfigured()).toBe(false);
    const res = await twilio.sendSms('+919900000201', MEDICATION_DUE_SMS_BODY);
    expect(res.sent).toBe(false);
    expect(res.skipped).toBe(true);
    if (prevSid !== undefined) process.env.TWILIO_ACCOUNT_SID = prevSid;
  });

  it('uses the exact required SMS reminder message body', () => {
    expect(MEDICATION_DUE_SMS_BODY).toBe('Reminder !! Medicine is due');
  });
});
