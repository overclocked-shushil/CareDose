import { ConflictException } from '@nestjs/common';
import type { AuthContext } from '../auth/auth-context';
import {
  DEMO_NURSE_ALERT_SMS_BODY,
  MedicationSchedulesService,
} from './medication-schedules.service';
import type { TwilioSmsService } from '../reminders/twilio-sms.service';

describe('MedicationSchedulesService - Demo Nurse SMS Alert', () => {
  const orgAdminAuth: AuthContext = {
    userId: 'admin-1',
    role: 'org_admin',
    organizationId: 'org-1',
    mustChangePassword: false,
  };

  it('uses the exact required demo SMS alert message', () => {
    expect(DEMO_NURSE_ALERT_SMS_BODY).toBe('Alert!! You have to give medicine to patients');
  });

  it('prevents duplicate concurrent demo alert submissions per organization', async () => {
    const fakeTwilio = { isConfigured: () => true, sendSms: jest.fn() } as unknown as TwilioSmsService;
    const svc = new MedicationSchedulesService(fakeTwilio);
    (svc as unknown as { demoAlertInFlight: Set<string> }).demoAlertInFlight.add('org-1');
    await expect(svc.sendDemoNurseAlert(orgAdminAuth)).rejects.toThrow(ConflictException);
  });

  it('normalizes Indian mobile numbers and rejects invalid ones cleanly', () => {
    const fakeTwilio = { isConfigured: () => false, sendSms: jest.fn() } as unknown as TwilioSmsService;
    const svc = new MedicationSchedulesService(fakeTwilio);
    const norm = (svc as unknown as { normalizeRecipientMobile: (s?: string) => string | null })
      .normalizeRecipientMobile;
    expect(norm('9876543210')).toBe('+919876543210');
    expect(norm('+91 98765 43210')).toBe('+919876543210');
    expect(norm('12345')).toBeNull();
  });
});
