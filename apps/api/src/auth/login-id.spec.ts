import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { isValidLoginId } from '@caredose/shared';
import { AccountsService } from './accounts.service';
import { generateInternalEmail, generateLoginId, LoginIdService } from './login-id.service';
import * as supabaseAdmin from './supabase-admin';

jest.mock('./supabase-admin', () => ({
  getSupabaseAdminClient: jest.fn(),
  getSupabaseAnonClient: jest.fn(),
}));

describe('LoginIdService & AccountsService', () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  describe('generateLoginId & generateInternalEmail', () => {
    it('generates valid prefixed Login IDs for every account type', () => {
      expect(generateLoginId('patient')).toMatch(/^PAT-[A-Z0-9]{8}$/);
      expect(generateLoginId('family')).toMatch(/^FAM-[A-Z0-9]{8}$/);
      expect(generateLoginId('nurse_caregiver')).toMatch(/^NUR-[A-Z0-9]{8}$/);
      expect(generateLoginId('org_admin')).toMatch(/^ADM-[A-Z0-9]{8}$/);
      expect(generateLoginId('super_admin')).toMatch(/^SAD-[A-Z0-9]{8}$/);
      expect(isValidLoginId(generateLoginId('patient'))).toBe(true);
    });

    it('generates non-PII synthetic internal emails', () => {
      const email = generateInternalEmail();
      expect(email).toMatch(/^u\.[a-f0-9]{24}@auth\.caredose\.internal$/);
    });
  });

  describe('LoginIdService.authenticateWithLoginId', () => {
    it('returns generic invalid credentials error for malformed Login ID', async () => {
      const service = new LoginIdService();
      await expect(service.authenticateWithLoginId('bad-id', 'secret123')).rejects.toThrow(
        new UnauthorizedException('Invalid Login ID or password.'),
      );
    });

    it('returns generic invalid credentials error when Login ID is not found', async () => {
      (supabaseAdmin.getSupabaseAdminClient as jest.Mock).mockReturnValue({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
            }),
          }),
        }),
      });

      const service = new LoginIdService();
      await expect(service.authenticateWithLoginId('pat-23456789', 'secret123')).rejects.toThrow(
        new UnauthorizedException('Invalid Login ID or password.'),
      );
    });

    it('normalizes Login ID, resolves internal email, and returns Supabase session', async () => {
      (supabaseAdmin.getSupabaseAdminClient as jest.Mock).mockReturnValue({
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: jest.fn().mockResolvedValue({
                data: {
                  login_id: 'NUR-23456789',
                  user_id: 'user-1',
                  internal_email: 'u.abcdef0123456789abcdef01@auth.caredose.internal',
                },
                error: null,
              }),
            }),
          }),
        }),
      });

      const signInWithPassword = jest.fn().mockResolvedValue({
        data: {
          session: {
            access_token: 'acc-tok',
            refresh_token: 'ref-tok',
            expires_in: 3600,
            expires_at: 1234567890,
          },
        },
        error: null,
      });
      (supabaseAdmin.getSupabaseAnonClient as jest.Mock).mockReturnValue({
        auth: { signInWithPassword },
      });

      const service = new LoginIdService();
      const res = await service.authenticateWithLoginId('  nur-23456789 ', 'MyPass123!');

      expect(signInWithPassword).toHaveBeenCalledWith({
        email: 'u.abcdef0123456789abcdef01@auth.caredose.internal',
        password: 'MyPass123!',
      });
      expect(res).toEqual({
        loginId: 'NUR-23456789',
        mustChangePassword: false,
        session: {
          accessToken: 'acc-tok',
          refreshToken: 'ref-tok',
          expiresIn: 3600,
          expiresAt: 1234567890,
        },
      });
    });
  });

  describe('AccountsService hierarchy & org scoping', () => {
    it('prevents org_admin from creating another org_admin or super_admin', async () => {
      const service = new AccountsService();
      const orgAdmin = { userId: 'u-org', role: 'org_admin' as const, organizationId: 'org-1' };

      await expect(
        service.createAccount(orgAdmin, {
          accountType: 'org_admin',
          displayName: 'Another Admin',
          password: 'Password123!',
        }),
      ).rejects.toThrow(ForbiddenException);

      await expect(
        service.createAccount(orgAdmin, {
          accountType: 'super_admin',
          displayName: 'Escalated Admin',
          password: 'Password123!',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('prevents org_admin from creating accounts in another organization', async () => {
      const service = new AccountsService();
      const orgAdmin = { userId: 'u-org', role: 'org_admin' as const, organizationId: 'org-1' };

      await expect(
        service.createAccount(orgAdmin, {
          accountType: 'nurse_caregiver',
          displayName: 'Nurse Priya',
          password: 'Password123!',
          organizationId: 'org-2',
        }),
      ).rejects.toThrow(ForbiddenException);
    });

    it('requires organizationId when super_admin creates an org_admin', async () => {
      const service = new AccountsService();
      const superAdmin = {
        userId: 'u-super',
        role: 'super_admin' as const,
        organizationId: 'platform',
      };

      await expect(
        service.createAccount(superAdmin, {
          accountType: 'org_admin',
          displayName: 'Org Admin',
          password: 'Password123!',
        }),
      ).rejects.toThrow(BadRequestException);
    });

    it('prevents nurse_caregiver and patient_family from creating any account', async () => {
      const service = new AccountsService();
      await expect(
        service.createAccount(
          { userId: 'u-nurse', role: 'nurse_caregiver', organizationId: 'org-1' },
          { accountType: 'patient', displayName: 'Patient A', password: 'Password123!' },
        ),
      ).rejects.toThrow(ForbiddenException);
    });
  });
});
