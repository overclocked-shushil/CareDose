import { BadRequestException, ConflictException, ForbiddenException } from '@nestjs/common';
import type { AuthContext } from './auth-context';
import { encryptOrganizationContact } from './identity-vault.crypto';
import { OrganizationsService } from './organizations.service';
import * as supabaseAdmin from './supabase-admin';

const SUPER_ADMIN: AuthContext = {
  userId: '00000000-0000-4000-8000-000000000001',
  role: 'super_admin',
  organizationId: '',
};

const ORG_ADMIN: AuthContext = {
  userId: '00000000-0000-4000-8000-000000000002',
  role: 'org_admin',
  organizationId: '11111111-1111-4111-8111-111111111101',
};

describe('OrganizationsService', () => {
  const service = new OrganizationsService();

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('rejects non-super-admin actors when creating an organization', async () => {
    await expect(
      service.createOrganization(ORG_ADMIN, {
        name: 'Test Care Home',
        organizationType: 'old_age_home',
        contactPerson: 'Dr. Rao',
        contactEmail: 'rao@example.org',
        contactPhone: '9876543210',
        state: 'Karnataka',
        city: 'Bengaluru',
        address: '12 MG Road, Bengaluru',
        plan: 'Standard',
        status: 'active',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('validates email and mobile number formats', async () => {
    await expect(
      service.createOrganization(SUPER_ADMIN, {
        name: 'Test Care Home',
        organizationType: 'old_age_home',
        contactPerson: 'Dr. Rao',
        contactEmail: 'invalid-email',
        contactPhone: '9876543210',
        state: 'Karnataka',
        city: 'Bengaluru',
        address: '12 MG Road, Bengaluru',
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      service.createOrganization(SUPER_ADMIN, {
        name: 'Test Care Home',
        organizationType: 'old_age_home',
        contactPerson: 'Dr. Rao',
        contactEmail: 'rao@example.org',
        contactPhone: '12345',
        state: 'Karnataka',
        city: 'Bengaluru',
        address: '12 MG Road, Bengaluru',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('encrypts organization contact PII using AES-256-GCM envelope layout', () => {
    const encrypted = encryptOrganizationContact({
      contactPerson: 'Dr. Kavita Rao',
      contactEmail: 'Kavita@Example.org',
      contactPhone: '+91 98765 43210',
    });

    expect(encrypted.encryptionAlg).toBe('aes-256-gcm');
    expect(encrypted.contactPersonEncHex.startsWith('\\x')).toBe(true);
    expect(encrypted.contactEmailEncHex.startsWith('\\x')).toBe(true);
    expect(encrypted.contactPhoneEncHex.startsWith('\\x')).toBe(true);
    expect(encrypted.dekWrappedHex.startsWith('\\x')).toBe(true);
  });

  it('rejects duplicate organizations in the same city and state', async () => {
    const chain = {
      select: jest.fn().mockReturnThis(),
      ilike: jest.fn().mockReturnThis(),
      maybeSingle: jest.fn().mockResolvedValue({ data: { id: 'existing-id' }, error: null }),
    };

    jest.spyOn(supabaseAdmin, 'getSupabaseAdminClient').mockReturnValue({
      from: jest.fn().mockReturnValue(chain),
    } as unknown as ReturnType<typeof supabaseAdmin.getSupabaseAdminClient>);

    await expect(
      service.createOrganization(SUPER_ADMIN, {
        name: 'Ananda Care Home',
        organizationType: 'old_age_home',
        contactPerson: 'Dr. Rao',
        contactEmail: 'rao@example.org',
        contactPhone: '9876543210',
        state: 'Karnataka',
        city: 'Bengaluru',
        address: '12 MG Road, Bengaluru',
      }),
    ).rejects.toThrow(ConflictException);
  });
});
