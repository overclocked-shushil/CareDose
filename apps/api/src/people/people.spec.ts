import { BadRequestException, ForbiddenException } from '@nestjs/common';
import type { AuthContext } from '../auth/auth-context';
import { generateHealthId, isValidHealthIdFormat, maskHealthId } from './health-id';
import { PatientsService } from './patients.service';
import { StaffService } from './staff.service';

const NURSE_ACTOR: AuthContext = {
  userId: '00000000-0000-4000-8000-000000000010',
  role: 'nurse_caregiver',
  organizationId: '11111111-1111-4111-8111-111111111101',
};

const ORG_ADMIN_ACTOR: AuthContext = {
  userId: '00000000-0000-4000-8000-000000000011',
  role: 'org_admin',
  organizationId: '11111111-1111-4111-8111-111111111101',
};

describe('People Management (Health ID, StaffService, PatientsService)', () => {
  const staffService = new StaffService();
  const patientsService = new PatientsService();

  it('generates valid CareDose Health IDs with Mod-36 check digit and masking', () => {
    for (let i = 0; i < 20; i += 1) {
      const id = generateHealthId();
      expect(isValidHealthIdFormat(id)).toBe(true);
      expect(maskHealthId(id)).toMatch(/^CD-\*{4}-\*{4}-[A-Z0-9]{4}$/);
    }
    expect(isValidHealthIdFormat('CD-0000-0000-0001')).toBe(false);
  });

  it('forbids non-org-admin actors from creating staff or patients', async () => {
    await expect(
      staffService.createStaff(NURSE_ACTOR, {} as Parameters<StaffService['createStaff']>[1]),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      patientsService.createPatient(
        NURSE_ACTOR,
        {} as Parameters<PatientsService['createPatient']>[1],
      ),
    ).rejects.toThrow(ForbiddenException);
  });

  it('requires professional registration fields for registered_nurse and senior_nurse', async () => {
    await expect(
      staffService.createStaff(ORG_ADMIN_ACTOR, {
        fullName: 'Anita Sharma',
        dateOfBirth: '1990-05-12',
        mobileNumber: '9876543210',
        email: 'anita@example.org',
        gender: 'Female',
        residentialAddress: '12 Indiranagar, Bengaluru',
        city: 'Bengaluru',
        state: 'Karnataka',
        pinCode: '560038',
        staffRole: 'registered_nurse',
        joiningDate: '2026-12-01',
        employmentStatus: 'active',
        preferredLocale: 'en',
        assignedShift: 'Morning (07:00 – 14:00 IST)',
        emergencyContactName: 'Ramesh Sharma',
        emergencyContactMobile: '9876543211',
        emergencyContactRelationship: 'Spouse',
        qualification: 'B.Sc. Nursing',
        qualificationInstitution: 'NIMHANS College',
        qualificationCompletionYear: '2014',
        verificationStatus: 'verified',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects representative_authorized patient with self_consent authorizationType', async () => {
    await expect(
      patientsService.createPatient(ORG_ADMIN_ACTOR, {
        fullLegalName: 'Kamala Devi',
        dateOfBirth: '1945-03-20',
        gender: 'Female',
        preferredName: 'Kamala',
        mobileNumber: '9876543210',
        email: 'kamala@example.org',
        residentialAddress: '45 Jayanagar, Bengaluru',
        city: 'Bengaluru',
        state: 'Karnataka',
        pinCode: '560041',
        emergencyContactName: 'Suresh Kumar',
        emergencyContactMobile: '9876543212',
        emergencyContactRelationship: 'Son',
        admissionDate: '2026-12-01',
        roomNumber: '101',
        bedNumber: 'A',
        preferredLocale: 'en',
        assignedStaffId: '22222222-2222-4222-8222-222222222201',
        accessibilityRequirements: 'Wheelchair assistance',
        authorizationStatus: 'representative_authorized',
        authorizedRepresentativeName: 'Suresh Kumar',
        representativeRelationship: 'Legal Guardian',
        representativeContact: '9876543212',
        authorizationType: 'self_consent',
      }),
    ).rejects.toThrow(BadRequestException);
  });

  it('forbids non-org-admin actors from managing nurse login accounts', async () => {
    await expect(
      staffService.provisionStaffAccount(NURSE_ACTOR, 'staff-1'),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      staffService.setStaffAccountStatus(NURSE_ACTOR, 'staff-1', false),
    ).rejects.toThrow(ForbiddenException);

    await expect(
      staffService.resetStaffAccountPassword(NURSE_ACTOR, 'staff-1'),
    ).rejects.toThrow(ForbiddenException);
  });

  it('validates isActive boolean when updating nurse login account status', async () => {
    await expect(
      staffService.setStaffAccountStatus(
        ORG_ADMIN_ACTOR,
        'staff-1',
        'false' as unknown as boolean,
      ),
    ).rejects.toThrow(BadRequestException);
  });
});
