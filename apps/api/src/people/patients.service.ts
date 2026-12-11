import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
  Optional,
} from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { SUPPORTED_LOCALES, type Locale } from '@caredose/shared';
import { AccountsService } from '../auth/accounts.service';
import type { AuthContext } from '../auth/auth-context';
import { decryptVaultFields, encryptVaultFields } from '../auth/identity-vault.crypto';
import { getSupabaseAdminClient } from '../auth/supabase-admin';
import { generateHealthId, isValidHealthIdFormat, maskHealthId } from './health-id';

export type PatientStatus = 'pending_registration' | 'active' | 'inactive' | 'discharged';
export type AuthorizationStatus =
  | 'patient_consented'
  | 'representative_authorized'
  | 'pending'
  | 'revoked';
export type AuthorizationType =
  | 'self_consent'
  | 'legal_guardian'
  | 'power_of_attorney'
  | 'court_appointed'
  | 'next_of_kin_documented';

export interface CreatePatientInput {
  // Identity
  fullLegalName: string;
  dateOfBirth: string;
  gender: string;
  preferredName: string;
  // Contact
  mobileNumber: string;
  email: string;
  residentialAddress: string;
  city: string;
  state: string;
  pinCode: string;
  // Emergency Contact
  emergencyContactName: string;
  emergencyContactMobile: string;
  emergencyContactRelationship: string;
  // Facility
  admissionDate: string;
  roomNumber: string;
  bedNumber: string;
  preferredLocale: Locale;
  // Care Coordination
  assignedStaffId: string;
  accessibilityRequirements: string;
  // Consent & Authorization
  authorizationStatus: AuthorizationStatus;
  authorizedRepresentativeName: string;
  representativeRelationship: string;
  representativeContact: string;
  authorizationType: AuthorizationType;
  authorizationRecordReference?: string;
}

export interface UpdatePatientInput {
  fullLegalName?: string;
  dateOfBirth?: string;
  gender?: string;
  preferredName?: string;
  mobileNumber?: string;
  email?: string;
  residentialAddress?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  emergencyContactName?: string;
  emergencyContactMobile?: string;
  emergencyContactRelationship?: string;
  admissionDate?: string;
  roomNumber?: string;
  bedNumber?: string;
  preferredLocale?: Locale;
  assignedStaffId?: string;
  accessibilityRequirements?: string;
  authorizationStatus?: AuthorizationStatus;
  authorizedRepresentativeName?: string;
  representativeRelationship?: string;
  representativeContact?: string;
  authorizationType?: AuthorizationType;
  authorizationRecordReference?: string;
}

export interface PatientSummary {
  healthId: string;
  maskedHealthId: string;
  orgId: string;
  fullLegalName: string;
  preferredName: string;
  patientStatus: PatientStatus;
  admissionDate: string;
  roomNumber: string;
  bedNumber: string;
  preferredLocale: string;
  assignedStaffId: string | null;
  assignedStaffName: string | null;
  authorizationStatus: AuthorizationStatus | null;
  createdAt: string;
}

export interface PatientAuthorizationEntry {
  id: string;
  authorizationStatus: AuthorizationStatus;
  authorizationType: AuthorizationType;
  authorizedRepresentativeName: string | null;
  representativeRelationship: string | null;
  representativeContact: string | null;
  authorizationRecordReference: string;
  recordedAt: string;
}

export interface PatientDetail extends PatientSummary {
  dateOfBirth: string | null;
  gender: string | null;
  mobileNumber: string | null;
  email: string | null;
  residentialAddress: string | null;
  city: string | null;
  state: string | null;
  pinCode: string | null;
  emergencyContactName: string | null;
  emergencyContactMobile: string | null;
  emergencyContactRelationship: string | null;
  accessibilityRequirements: string;
  hasLoginAccount: boolean;
  loginId: string | null;
  accountStatus: 'active' | 'inactive' | null;
  mustChangePassword: boolean | null;
  authorizations: PatientAuthorizationEntry[];
}

export interface PatientListResponse {
  items: PatientSummary[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    totalPatients: number;
    activeResidents: number;
    inactiveResidents: number;
    pendingRegistration: number;
  };
}

const VALID_PATIENT_STATUSES = new Set<PatientStatus>([
  'pending_registration',
  'active',
  'inactive',
  'discharged',
]);
const VALID_AUTH_STATUSES = new Set<AuthorizationStatus>([
  'patient_consented',
  'representative_authorized',
  'pending',
  'revoked',
]);
const VALID_AUTH_TYPES = new Set<AuthorizationType>([
  'self_consent',
  'legal_guardian',
  'power_of_attorney',
  'court_appointed',
  'next_of_kin_documented',
]);

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isValidMobile(mobile: string): boolean {
  const digits = mobile.replace(/[^0-9]/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function isValidPinCode(pin: string): boolean {
  return /^\d{6}$/.test(pin.trim());
}

function isValidDateStr(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value.trim()) && !Number.isNaN(Date.parse(value));
}

function requireNonEmpty(value: string | undefined, label: string, minLen = 2): string {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length < minLen) {
    throw new BadRequestException(`${label} must be at least ${minLen} characters.`);
  }
  return trimmed;
}

@Injectable()
export class PatientsService {
  constructor(@Optional() private readonly accountsService?: AccountsService) {}

  private assertOrgActor(actor: AuthContext, write = false): string {
    if (write && actor.role !== 'org_admin') {
      throw new ForbiddenException('Only Organization Admins can register or modify patients.');
    }
    if (!write && actor.role !== 'org_admin' && actor.role !== 'nurse_caregiver') {
      throw new ForbiddenException('Insufficient permissions to view patients.');
    }
    if (!actor.organizationId || actor.organizationId === 'platform') {
      throw new ForbiddenException('Missing organization context.');
    }
    return actor.organizationId;
  }

  async createPatient(actor: AuthContext, input: CreatePatientInput): Promise<PatientDetail> {
    const orgId = this.assertOrgActor(actor, true);

    const fullLegalName = requireNonEmpty(input.fullLegalName, 'Full Legal Name');
    if (!isValidDateStr(input.dateOfBirth ?? '')) {
      throw new BadRequestException('Date of Birth must be a valid YYYY-MM-DD date.');
    }
    const gender = requireNonEmpty(input.gender, 'Gender', 1);
    const preferredName = requireNonEmpty(input.preferredName, 'Preferred Name', 1);

    if (!isValidMobile(input.mobileNumber ?? '')) {
      throw new BadRequestException('Mobile Number must contain 10–15 digits.');
    }
    if (!isValidEmail(input.email ?? '')) {
      throw new BadRequestException('Please provide a valid Email Address.');
    }
    const residentialAddress = requireNonEmpty(
      input.residentialAddress,
      'Complete Residential Address',
      5,
    );
    const city = requireNonEmpty(input.city, 'City');
    const state = requireNonEmpty(input.state, 'State');
    if (!isValidPinCode(input.pinCode ?? '')) {
      throw new BadRequestException('PIN Code must be a valid 6-digit code.');
    }

    const emergencyContactName = requireNonEmpty(
      input.emergencyContactName,
      'Emergency Contact Full Name',
    );
    if (!isValidMobile(input.emergencyContactMobile ?? '')) {
      throw new BadRequestException('Emergency Contact Mobile Number must contain 10–15 digits.');
    }
    const emergencyContactRelationship = requireNonEmpty(
      input.emergencyContactRelationship,
      'Relationship with Patient',
    );

    if (!isValidDateStr(input.admissionDate ?? '')) {
      throw new BadRequestException('Admission Date must be a valid YYYY-MM-DD date.');
    }
    const roomNumber = requireNonEmpty(input.roomNumber, 'Room Number', 1);
    const bedNumber = requireNonEmpty(input.bedNumber, 'Bed Number', 1);
    if (!(SUPPORTED_LOCALES as readonly string[]).includes(input.preferredLocale)) {
      throw new BadRequestException('Preferred Language must be en, hi, or kn.');
    }

    const assignedStaffId = requireNonEmpty(input.assignedStaffId, 'Assigned Nurse/Caregiver', 10);
    const accessibilityRequirements = requireNonEmpty(
      input.accessibilityRequirements,
      'Accessibility and Assistance Requirements',
      2,
    );

    if (!VALID_AUTH_STATUSES.has(input.authorizationStatus)) {
      throw new BadRequestException('Invalid Consent/Authorization Status.');
    }
    if (!VALID_AUTH_TYPES.has(input.authorizationType)) {
      throw new BadRequestException('Invalid Authorization Type.');
    }

    const repName = requireNonEmpty(
      input.authorizedRepresentativeName,
      'Authorized Representative Name',
    );
    const repRelationship = requireNonEmpty(
      input.representativeRelationship,
      'Representative Relationship',
    );
    if (!isValidMobile(input.representativeContact ?? '')) {
      throw new BadRequestException('Representative Contact Number must contain 10–15 digits.');
    }

    if (
      input.authorizationStatus === 'representative_authorized' &&
      input.authorizationType === 'self_consent'
    ) {
      throw new BadRequestException(
        'Representative authorization requires a legal representative Authorization Type (not self_consent).',
      );
    }

    const patientStatus: PatientStatus =
      input.authorizationStatus === 'patient_consented' ||
      input.authorizationStatus === 'representative_authorized'
        ? 'active'
        : 'pending_registration';

    const admin = getSupabaseAdminClient();

    // Verify assigned staff belongs to this organization and is active
    const { data: staffRow, error: staffError } = await admin
      .from('organization_staff')
      .select('id, employment_status')
      .eq('id', assignedStaffId)
      .eq('org_id', orgId)
      .maybeSingle();
    if (staffError || !staffRow) {
      throw new BadRequestException('Assigned Nurse/Caregiver not found in this organization.');
    }
    if (staffRow.employment_status !== 'active') {
      throw new BadRequestException('Assigned Nurse/Caregiver must be active.');
    }

    const healthId = await this.allocateUniqueHealthId(admin);
    const masked = maskHealthId(healthId);
    const authRef =
      input.authorizationRecordReference?.trim() ||
      `AUTH-${randomBytes(4).toString('hex').toUpperCase()}`;

    const encryptedIdentity = encryptVaultFields({
      fullLegalName,
      preferredName,
      dob: input.dateOfBirth.trim(),
      gender,
      mobileNumber: input.mobileNumber.trim(),
      email: input.email.trim().toLowerCase(),
      residentialAddress,
      city,
      state,
      pinCode: input.pinCode.trim(),
      emergencyContactName,
      emergencyContactMobile: input.emergencyContactMobile.trim(),
      emergencyContactRelationship,
    });

    const encryptedAuth = encryptVaultFields({
      repName,
      repRelationship,
      repContact: input.representativeContact.trim(),
    });

    let clinicalInserted = false;
    let patientIdentityInserted = false;
    let residentIdentityInserted = false;

    try {
      const { error: clinicalErr } = await admin
        .schema('clinical')
        .from('patient_records')
        .insert({
          health_id: healthId,
          org_id: orgId,
          admission_date: input.admissionDate.trim(),
          patient_status: patientStatus,
          room_number: roomNumber,
          bed_number: bedNumber,
          preferred_locale: input.preferredLocale,
          accessibility_requirements: accessibilityRequirements,
          assigned_staff_id: assignedStaffId,
        });
      if (clinicalErr) {
        throw new Error(`clinical.patient_records insert failed: ${clinicalErr.message}`);
      }
      clinicalInserted = true;

      const { error: patVaultErr } = await admin
        .schema('identity_vault')
        .from('patient_identities')
        .insert({
          health_id: healthId,
          org_id: orgId,
          full_legal_name_enc: encryptedIdentity.encrypted.fullLegalName,
          preferred_name_enc: encryptedIdentity.encrypted.preferredName,
          dob_enc: encryptedIdentity.encrypted.dob,
          gender_enc: encryptedIdentity.encrypted.gender,
          mobile_enc: encryptedIdentity.encrypted.mobileNumber,
          email_enc: encryptedIdentity.encrypted.email,
          residential_address_enc: encryptedIdentity.encrypted.residentialAddress,
          city_enc: encryptedIdentity.encrypted.city,
          state_enc: encryptedIdentity.encrypted.state,
          pin_code_enc: encryptedIdentity.encrypted.pinCode,
          emergency_contact_name_enc: encryptedIdentity.encrypted.emergencyContactName,
          emergency_contact_mobile_enc: encryptedIdentity.encrypted.emergencyContactMobile,
          emergency_contact_relationship_enc:
            encryptedIdentity.encrypted.emergencyContactRelationship,
          dek_wrapped: encryptedIdentity.dekWrappedHex,
          encryption_key_id: encryptedIdentity.encryptionKeyId,
          encryption_key_version: encryptedIdentity.encryptionKeyVersion,
          encryption_alg: encryptedIdentity.encryptionAlg,
        });
      if (patVaultErr) {
        throw new Error(`identity_vault.patient_identities insert failed: ${patVaultErr.message}`);
      }
      patientIdentityInserted = true;

      // Keep identity_vault.resident_identities in sync for clinical/family consent FK compatibility
      const { error: resVaultErr } = await admin
        .schema('identity_vault')
        .from('resident_identities')
        .insert({
          organization_id: orgId,
          health_id: healthId,
          masked_health_id: masked,
          full_name_enc: encryptedIdentity.encrypted.fullLegalName,
          dob_enc: encryptedIdentity.encrypted.dob,
          emergency_contact_name_enc: encryptedIdentity.encrypted.emergencyContactName,
          emergency_contact_phone_enc: encryptedIdentity.encrypted.emergencyContactMobile,
          dek_wrapped: encryptedIdentity.dekWrappedHex,
          encryption_key_id: encryptedIdentity.encryptionKeyId,
          encryption_key_version: encryptedIdentity.encryptionKeyVersion,
          encryption_alg: encryptedIdentity.encryptionAlg,
          unit_bed_code: `${roomNumber}/${bedNumber}`,
          status: patientStatus === 'active' ? 'active' : 'inactive',
        });
      if (resVaultErr) {
        throw new Error(`identity_vault.resident_identities insert failed: ${resVaultErr.message}`);
      }
      residentIdentityInserted = true;

      const { error: authErr } = await admin
        .schema('identity_vault')
        .from('patient_authorizations')
        .insert({
          health_id: healthId,
          org_id: orgId,
          authorization_status: input.authorizationStatus,
          authorization_type: input.authorizationType,
          representative_name_enc: encryptedAuth.encrypted.repName,
          representative_relationship_enc: encryptedAuth.encrypted.repRelationship,
          representative_contact_enc: encryptedAuth.encrypted.repContact,
          authorization_record_reference: authRef,
          dek_wrapped: encryptedAuth.dekWrappedHex,
          encryption_key_id: encryptedAuth.encryptionKeyId,
          encryption_key_version: encryptedAuth.encryptionKeyVersion,
          encryption_alg: encryptedAuth.encryptionAlg,
          recorded_by: actor.userId,
        });
      if (authErr) {
        throw new Error(`identity_vault.patient_authorizations insert failed: ${authErr.message}`);
      }

      await this.writeAuditEvent(admin, {
        eventType: 'patient.registered',
        category: 'Administrative Events',
        actor,
        organizationId: orgId,
        resourceType: 'PatientRecord',
        resourceId: healthId,
        metadata: {
          patientStatus,
          authorizationStatus: input.authorizationStatus,
          authorizationType: input.authorizationType,
        },
      });

      await this.writeAuditEvent(admin, {
        eventType: 'patient.authorization_recorded',
        category: 'Security Events',
        actor,
        organizationId: orgId,
        resourceType: 'PatientAuthorization',
        resourceId: healthId,
        metadata: {
          authorizationStatus: input.authorizationStatus,
          authorizationType: input.authorizationType,
          authorizationRecordReference: authRef,
        },
      });

      return this.getPatientDetail(actor, healthId);
    } catch (err) {
      if (residentIdentityInserted) {
        await admin
          .schema('identity_vault')
          .from('resident_identities')
          .delete()
          .eq('health_id', healthId)
          .then(() => undefined, () => undefined);
      }
      if (patientIdentityInserted) {
        await admin
          .schema('identity_vault')
          .from('patient_identities')
          .delete()
          .eq('health_id', healthId)
          .then(() => undefined, () => undefined);
      }
      if (clinicalInserted) {
        await admin
          .schema('clinical')
          .from('patient_records')
          .delete()
          .eq('health_id', healthId)
          .then(() => undefined, () => undefined);
      }
      throw new InternalServerErrorException(
        err instanceof Error ? err.message : 'Failed to register patient.',
      );
    }
  }

  async listPatients(
    actor: AuthContext,
    filters?: {
      search?: string;
      status?: PatientStatus;
      page?: number;
      pageSize?: number;
    },
  ): Promise<PatientListResponse> {
    const orgId = this.assertOrgActor(actor, false);
    const admin = getSupabaseAdminClient();

    let query = admin
      .schema('clinical')
      .from('patient_records')
      .select(
        'health_id, org_id, admission_date, patient_status, room_number, bed_number, preferred_locale, assigned_staff_id, created_at',
      )
      .eq('org_id', orgId)
      .order('created_at', { ascending: false });

    // Nurses only see patients assigned to them
    if (actor.role === 'nurse_caregiver') {
      const { data: myStaff } = await admin
        .from('organization_staff')
        .select('id')
        .eq('org_id', orgId)
        .eq('user_id', actor.userId)
        .maybeSingle();
      if (!myStaff) {
        return {
          items: [],
          total: 0,
          page: 1,
          pageSize: 8,
          summary: {
            totalPatients: 0,
            activeResidents: 0,
            inactiveResidents: 0,
            pendingRegistration: 0,
          },
        };
      }
      query = query.eq('assigned_staff_id', myStaff.id as string);
    }

    const { data: records, error } = await query;
    if (error) {
      throw new InternalServerErrorException(`Failed to list patients: ${error.message}`);
    }

    const rows = records ?? [];
    const healthIds = rows.map((r) => r.health_id as string);
    const staffIds = Array.from(
      new Set(rows.map((r) => r.assigned_staff_id as string | null).filter(Boolean)),
    ) as string[];

    const identityMap = new Map<string, { fullLegalName: string; preferredName: string }>();
    const authStatusMap = new Map<string, AuthorizationStatus>();
    const staffNameMap = new Map<string, string>();

    if (healthIds.length > 0) {
      const [{ data: identities }, { data: authRows }] = await Promise.all([
        admin
          .schema('identity_vault')
          .from('patient_identities')
          .select('health_id, full_legal_name_enc, preferred_name_enc, dek_wrapped')
          .in('health_id', healthIds),
        admin
          .schema('identity_vault')
          .from('patient_authorizations')
          .select('health_id, authorization_status, recorded_at')
          .in('health_id', healthIds)
          .order('recorded_at', { ascending: false }),
      ]);

      for (const idRow of identities ?? []) {
        try {
          const dec = decryptVaultFields(
            {
              fullLegalName: idRow.full_legal_name_enc,
              preferredName: idRow.preferred_name_enc,
            },
            idRow.dek_wrapped as string,
          );
          identityMap.set(idRow.health_id as string, {
            fullLegalName: dec.fullLegalName ?? (idRow.health_id as string),
            preferredName: dec.preferredName ?? dec.fullLegalName ?? (idRow.health_id as string),
          });
        } catch {
          identityMap.set(idRow.health_id as string, {
            fullLegalName: idRow.health_id as string,
            preferredName: idRow.health_id as string,
          });
        }
      }

      for (const aRow of authRows ?? []) {
        const hid = aRow.health_id as string;
        if (!authStatusMap.has(hid)) {
          authStatusMap.set(hid, aRow.authorization_status as AuthorizationStatus);
        }
      }
    }

    if (staffIds.length > 0) {
      const { data: staffRows } = await admin
        .from('organization_staff')
        .select('id, user_profiles!inner(display_name)')
        .in('id', staffIds);
      for (const s of staffRows ?? []) {
        const prof = Array.isArray(s.user_profiles) ? s.user_profiles[0] : s.user_profiles;
        staffNameMap.set(s.id as string, (prof?.display_name as string) ?? 'Assigned Staff');
      }
    }

    const allItems: PatientSummary[] = rows.map((r) => {
      const hid = r.health_id as string;
      const ident = identityMap.get(hid);
      const staffId = (r.assigned_staff_id as string | null) ?? null;
      return {
        healthId: hid,
        maskedHealthId: maskHealthId(hid),
        orgId: r.org_id as string,
        fullLegalName: ident?.fullLegalName ?? hid,
        preferredName: ident?.preferredName ?? hid,
        patientStatus: r.patient_status as PatientStatus,
        admissionDate: r.admission_date as string,
        roomNumber: r.room_number as string,
        bedNumber: r.bed_number as string,
        preferredLocale: r.preferred_locale as string,
        assignedStaffId: staffId,
        assignedStaffName: staffId ? (staffNameMap.get(staffId) ?? null) : null,
        authorizationStatus: authStatusMap.get(hid) ?? null,
        createdAt: r.created_at as string,
      };
    });

    const summary = {
      totalPatients: allItems.length,
      activeResidents: allItems.filter((i) => i.patientStatus === 'active').length,
      inactiveResidents: allItems.filter(
        (i) => i.patientStatus === 'inactive' || i.patientStatus === 'discharged',
      ).length,
      pendingRegistration: allItems.filter((i) => i.patientStatus === 'pending_registration')
        .length,
    };

    const q = filters?.search?.trim().toLowerCase() ?? '';
    const filtered = allItems.filter((item) => {
      if (
        filters?.status &&
        VALID_PATIENT_STATUSES.has(filters.status) &&
        item.patientStatus !== filters.status
      ) {
        return false;
      }
      if (q) {
        const matches =
          item.fullLegalName.toLowerCase().includes(q) ||
          item.preferredName.toLowerCase().includes(q) ||
          item.healthId.toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });

    const pageSize = Math.min(50, Math.max(1, Number(filters?.pageSize ?? 8) || 8));
    const page = Math.max(1, Number(filters?.page ?? 1) || 1);
    const total = filtered.length;
    const start = (page - 1) * pageSize;

    return {
      items: filtered.slice(start, start + pageSize),
      total,
      page,
      pageSize,
      summary,
    };
  }

  async getPatientDetail(actor: AuthContext, rawHealthId: string): Promise<PatientDetail> {
    const orgId = this.assertOrgActor(actor, false);
    const healthId = rawHealthId.trim().toUpperCase();
    if (!isValidHealthIdFormat(healthId)) {
      throw new BadRequestException('Invalid CareDose Health ID format.');
    }

    const admin = getSupabaseAdminClient();
    const { data: rec, error } = await admin
      .schema('clinical')
      .from('patient_records')
      .select('*')
      .eq('health_id', healthId)
      .eq('org_id', orgId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Failed to load patient record: ${error.message}`);
    }
    if (!rec) {
      throw new NotFoundException('Patient record not found.');
    }

    if (actor.role === 'nurse_caregiver') {
      const { data: myStaff } = await admin
        .from('organization_staff')
        .select('id')
        .eq('org_id', orgId)
        .eq('user_id', actor.userId)
        .maybeSingle();
      if (!myStaff || myStaff.id !== rec.assigned_staff_id) {
        throw new ForbiddenException('You are only permitted to view patients assigned to you.');
      }
    }

    const [{ data: vault }, { data: authRows }] = await Promise.all([
      admin
        .schema('identity_vault')
        .from('patient_identities')
        .select('*')
        .eq('health_id', healthId)
        .maybeSingle(),
      admin
        .schema('identity_vault')
        .from('patient_authorizations')
        .select('*')
        .eq('health_id', healthId)
        .order('recorded_at', { ascending: false }),
    ]);

    let dec: Record<string, string | null> = {};
    if (vault?.dek_wrapped) {
      dec = decryptVaultFields(
        {
          fullLegalName: vault.full_legal_name_enc,
          preferredName: vault.preferred_name_enc,
          dob: vault.dob_enc,
          gender: vault.gender_enc,
          mobileNumber: vault.mobile_enc,
          email: vault.email_enc,
          residentialAddress: vault.residential_address_enc,
          city: vault.city_enc,
          state: vault.state_enc,
          pinCode: vault.pin_code_enc,
          emergencyContactName: vault.emergency_contact_name_enc,
          emergencyContactMobile: vault.emergency_contact_mobile_enc,
          emergencyContactRelationship: vault.emergency_contact_relationship_enc,
        },
        vault.dek_wrapped as string,
      );
    }

    let assignedStaffName: string | null = null;
    if (rec.assigned_staff_id) {
      const { data: sRow } = await admin
        .from('organization_staff')
        .select('id, user_profiles!inner(display_name)')
        .eq('id', rec.assigned_staff_id as string)
        .maybeSingle();
      if (sRow) {
        const prof = Array.isArray(sRow.user_profiles) ? sRow.user_profiles[0] : sRow.user_profiles;
        assignedStaffName = (prof?.display_name as string) ?? null;
      }
    }

    const authorizations: PatientAuthorizationEntry[] = (authRows ?? []).map((a) => {
      let repDec: Record<string, string | null> = {};
      if (a.dek_wrapped) {
        repDec = decryptVaultFields(
          {
            repName: a.representative_name_enc,
            repRelationship: a.representative_relationship_enc,
            repContact: a.representative_contact_enc,
          },
          a.dek_wrapped as string,
        );
      }
      return {
        id: a.id as string,
        authorizationStatus: a.authorization_status as AuthorizationStatus,
        authorizationType: a.authorization_type as AuthorizationType,
        authorizedRepresentativeName: repDec.repName ?? null,
        representativeRelationship: repDec.repRelationship ?? null,
        representativeContact: repDec.repContact ?? null,
        authorizationRecordReference: a.authorization_record_reference as string,
        recordedAt: a.recorded_at as string,
      };
    });

    let hasLoginAccount = false;
    let loginId: string | null = null;
    let accountStatus: 'active' | 'inactive' | null = null;
    let mustChangePassword: boolean | null = null;

    if (actor.role === 'org_admin') {
      let linkedUserId = (rec.patient_user_id as string | null) ?? null;
      if (!linkedUserId) {
        const { data: selfConsent } = await admin
          .schema('identity_vault')
          .from('family_consents')
          .select('family_user_id')
          .eq('organization_id', orgId)
          .eq('health_id', healthId)
          .eq('relationship', 'self')
          .maybeSingle();
        linkedUserId = (selfConsent?.family_user_id as string | null) ?? null;
      }

      if (linkedUserId) {
        const [{ data: profileRow }, { data: memberRow }] = await Promise.all([
          admin
            .from('user_profiles')
            .select('login_id, is_active, must_change_password')
            .eq('id', linkedUserId)
            .maybeSingle(),
          admin
            .from('organization_members')
            .select('status')
            .eq('user_id', linkedUserId)
            .eq('organization_id', orgId)
            .maybeSingle(),
        ]);

        if (profileRow) {
          hasLoginAccount = Boolean(profileRow.login_id);
          loginId = (profileRow.login_id as string | null) ?? null;
          accountStatus =
            Boolean(profileRow.is_active) && memberRow?.status === 'active'
              ? 'active'
              : 'inactive';
          mustChangePassword = Boolean(profileRow.must_change_password);
        }
      }
    }

    return {
      healthId,
      maskedHealthId: maskHealthId(healthId),
      orgId: rec.org_id as string,
      fullLegalName: dec.fullLegalName ?? healthId,
      preferredName: dec.preferredName ?? dec.fullLegalName ?? healthId,
      patientStatus: rec.patient_status as PatientStatus,
      admissionDate: rec.admission_date as string,
      roomNumber: rec.room_number as string,
      bedNumber: rec.bed_number as string,
      preferredLocale: rec.preferred_locale as string,
      assignedStaffId: (rec.assigned_staff_id as string | null) ?? null,
      assignedStaffName,
      authorizationStatus: authorizations[0]?.authorizationStatus ?? null,
      createdAt: rec.created_at as string,
      dateOfBirth: dec.dob ?? null,
      gender: dec.gender ?? null,
      mobileNumber: dec.mobileNumber ?? null,
      email: dec.email ?? null,
      residentialAddress: dec.residentialAddress ?? null,
      city: dec.city ?? null,
      state: dec.state ?? null,
      pinCode: dec.pinCode ?? null,
      emergencyContactName: dec.emergencyContactName ?? null,
      emergencyContactMobile: dec.emergencyContactMobile ?? null,
      emergencyContactRelationship: dec.emergencyContactRelationship ?? null,
      accessibilityRequirements: rec.accessibility_requirements as string,
      hasLoginAccount,
      loginId,
      accountStatus,
      mustChangePassword,
      authorizations,
    };
  }

  async updatePatient(
    actor: AuthContext,
    rawHealthId: string,
    input: UpdatePatientInput,
  ): Promise<PatientDetail> {
    const orgId = this.assertOrgActor(actor, true);
    const existing = await this.getPatientDetail(actor, rawHealthId);
    const admin = getSupabaseAdminClient();

    const nextAssignedStaffId = input.assignedStaffId ?? existing.assignedStaffId;
    if (nextAssignedStaffId) {
      const { data: staffRow } = await admin
        .from('organization_staff')
        .select('id, employment_status')
        .eq('id', nextAssignedStaffId)
        .eq('org_id', orgId)
        .maybeSingle();
      if (!staffRow) {
        throw new BadRequestException('Assigned Nurse/Caregiver not found in this organization.');
      }
    }

    const nextLocale = (input.preferredLocale ?? existing.preferredLocale) as Locale;
    if (!(SUPPORTED_LOCALES as readonly string[]).includes(nextLocale)) {
      throw new BadRequestException('Preferred Language must be en, hi, or kn.');
    }

    const nextRoom = input.roomNumber ? requireNonEmpty(input.roomNumber, 'Room Number', 1) : existing.roomNumber;
    const nextBed = input.bedNumber ? requireNonEmpty(input.bedNumber, 'Bed Number', 1) : existing.bedNumber;
    const nextAdmission = input.admissionDate ?? existing.admissionDate;
    if (!isValidDateStr(nextAdmission)) {
      throw new BadRequestException('Admission Date must be YYYY-MM-DD.');
    }

    const nextFullName = input.fullLegalName
      ? requireNonEmpty(input.fullLegalName, 'Full Legal Name')
      : existing.fullLegalName;
    const nextPrefName = input.preferredName
      ? requireNonEmpty(input.preferredName, 'Preferred Name', 1)
      : existing.preferredName;
    const nextEmail = input.email !== undefined ? input.email.trim().toLowerCase() : (existing.email ?? '');
    if (!isValidEmail(nextEmail)) {
      throw new BadRequestException('Please provide a valid Email Address.');
    }
    const nextMobile =
      input.mobileNumber !== undefined ? input.mobileNumber.trim() : (existing.mobileNumber ?? '');
    if (!isValidMobile(nextMobile)) {
      throw new BadRequestException('Mobile Number must contain 10–15 digits.');
    }

    const encryptedIdentity = encryptVaultFields({
      fullLegalName: nextFullName,
      preferredName: nextPrefName,
      dob: input.dateOfBirth ?? existing.dateOfBirth ?? '',
      gender: input.gender ?? existing.gender ?? '',
      mobileNumber: nextMobile,
      email: nextEmail,
      residentialAddress: input.residentialAddress ?? existing.residentialAddress ?? '',
      city: input.city ?? existing.city ?? '',
      state: input.state ?? existing.state ?? '',
      pinCode: input.pinCode ?? existing.pinCode ?? '',
      emergencyContactName: input.emergencyContactName ?? existing.emergencyContactName ?? '',
      emergencyContactMobile:
        input.emergencyContactMobile ?? existing.emergencyContactMobile ?? '',
      emergencyContactRelationship:
        input.emergencyContactRelationship ?? existing.emergencyContactRelationship ?? '',
    });

    await admin
      .schema('clinical')
      .from('patient_records')
      .update({
        admission_date: nextAdmission,
        room_number: nextRoom,
        bed_number: nextBed,
        preferred_locale: nextLocale,
        accessibility_requirements:
          input.accessibilityRequirements ?? existing.accessibilityRequirements,
        assigned_staff_id: nextAssignedStaffId,
      })
      .eq('health_id', existing.healthId)
      .eq('org_id', orgId);

    await admin
      .schema('identity_vault')
      .from('patient_identities')
      .update({
        full_legal_name_enc: encryptedIdentity.encrypted.fullLegalName,
        preferred_name_enc: encryptedIdentity.encrypted.preferredName,
        dob_enc: encryptedIdentity.encrypted.dob,
        gender_enc: encryptedIdentity.encrypted.gender,
        mobile_enc: encryptedIdentity.encrypted.mobileNumber,
        email_enc: encryptedIdentity.encrypted.email,
        residential_address_enc: encryptedIdentity.encrypted.residentialAddress,
        city_enc: encryptedIdentity.encrypted.city,
        state_enc: encryptedIdentity.encrypted.state,
        pin_code_enc: encryptedIdentity.encrypted.pinCode,
        emergency_contact_name_enc: encryptedIdentity.encrypted.emergencyContactName,
        emergency_contact_mobile_enc: encryptedIdentity.encrypted.emergencyContactMobile,
        emergency_contact_relationship_enc:
          encryptedIdentity.encrypted.emergencyContactRelationship,
        dek_wrapped: encryptedIdentity.dekWrappedHex,
        encryption_key_id: encryptedIdentity.encryptionKeyId,
        encryption_key_version: encryptedIdentity.encryptionKeyVersion,
      })
      .eq('health_id', existing.healthId);

    await admin
      .schema('identity_vault')
      .from('resident_identities')
      .update({
        full_name_enc: encryptedIdentity.encrypted.fullLegalName,
        dob_enc: encryptedIdentity.encrypted.dob,
        emergency_contact_name_enc: encryptedIdentity.encrypted.emergencyContactName,
        emergency_contact_phone_enc: encryptedIdentity.encrypted.emergencyContactMobile,
        dek_wrapped: encryptedIdentity.dekWrappedHex,
        unit_bed_code: `${nextRoom}/${nextBed}`,
      })
      .eq('health_id', existing.healthId);

    // Append-only consent/authorization update if authorization fields were provided
    if (input.authorizationStatus || input.authorizationType) {
      const latestAuth = existing.authorizations[0];
      const nextAuthStatus = input.authorizationStatus ?? latestAuth?.authorizationStatus ?? 'pending';
      const nextAuthType = input.authorizationType ?? latestAuth?.authorizationType ?? 'self_consent';
      if (!VALID_AUTH_STATUSES.has(nextAuthStatus) || !VALID_AUTH_TYPES.has(nextAuthType)) {
        throw new BadRequestException('Invalid authorization status or type.');
      }
      if (nextAuthStatus === 'representative_authorized' && nextAuthType === 'self_consent') {
        throw new BadRequestException(
          'Representative authorization requires a legal representative Authorization Type.',
        );
      }

      const repName = requireNonEmpty(
        input.authorizedRepresentativeName ?? latestAuth?.authorizedRepresentativeName ?? undefined,
        'Authorized Representative Name',
      );
      const repRelationship = requireNonEmpty(
        input.representativeRelationship ?? latestAuth?.representativeRelationship ?? undefined,
        'Representative Relationship',
      );
      const repContact = input.representativeContact ?? latestAuth?.representativeContact ?? '';
      if (!isValidMobile(repContact)) {
        throw new BadRequestException('Representative Contact Number must contain 10–15 digits.');
      }
      const authRef =
        input.authorizationRecordReference?.trim() ||
        `AUTH-${randomBytes(4).toString('hex').toUpperCase()}`;

      const encryptedAuth = encryptVaultFields({
        repName,
        repRelationship,
        repContact: repContact.trim(),
      });

      await admin
        .schema('identity_vault')
        .from('patient_authorizations')
        .insert({
          health_id: existing.healthId,
          org_id: orgId,
          authorization_status: nextAuthStatus,
          authorization_type: nextAuthType,
          representative_name_enc: encryptedAuth.encrypted.repName,
          representative_relationship_enc: encryptedAuth.encrypted.repRelationship,
          representative_contact_enc: encryptedAuth.encrypted.repContact,
          authorization_record_reference: authRef,
          dek_wrapped: encryptedAuth.dekWrappedHex,
          encryption_key_id: encryptedAuth.encryptionKeyId,
          encryption_key_version: encryptedAuth.encryptionKeyVersion,
          encryption_alg: encryptedAuth.encryptionAlg,
          recorded_by: actor.userId,
        });

      await this.writeAuditEvent(admin, {
        eventType: 'patient.authorization_recorded',
        category: 'Security Events',
        actor,
        organizationId: orgId,
        resourceType: 'PatientAuthorization',
        resourceId: existing.healthId,
        metadata: {
          authorizationStatus: nextAuthStatus,
          authorizationType: nextAuthType,
          authorizationRecordReference: authRef,
        },
      });
    }

    await this.writeAuditEvent(admin, {
      eventType: 'patient.updated',
      category: 'Administrative Events',
      actor,
      organizationId: orgId,
      resourceType: 'PatientRecord',
      resourceId: existing.healthId,
    });

    return this.getPatientDetail(actor, existing.healthId);
  }

  async setPatientStatus(
    actor: AuthContext,
    rawHealthId: string,
    patientStatus: PatientStatus,
  ): Promise<{ healthId: string; patientStatus: PatientStatus }> {
    const orgId = this.assertOrgActor(actor, true);
    if (!VALID_PATIENT_STATUSES.has(patientStatus)) {
      throw new BadRequestException(
        'Patient status must be pending_registration, active, inactive, or discharged.',
      );
    }

    const existing = await this.getPatientDetail(actor, rawHealthId);
    if (
      patientStatus === 'active' &&
      existing.authorizationStatus !== 'patient_consented' &&
      existing.authorizationStatus !== 'representative_authorized'
    ) {
      throw new BadRequestException(
        'Cannot activate patient without documented patient consent or authorized representative approval.',
      );
    }

    const admin = getSupabaseAdminClient();
    const { error } = await admin
      .schema('clinical')
      .from('patient_records')
      .update({ patient_status: patientStatus })
      .eq('health_id', existing.healthId)
      .eq('org_id', orgId);

    if (error) {
      throw new InternalServerErrorException(`Failed to update patient status: ${error.message}`);
    }

    await admin
      .schema('identity_vault')
      .from('resident_identities')
      .update({
        status:
          patientStatus === 'active'
            ? 'active'
            : patientStatus === 'discharged'
              ? 'discharged'
              : 'inactive',
      })
      .eq('health_id', existing.healthId);

    await this.writeAuditEvent(admin, {
      eventType:
        patientStatus === 'discharged' ? 'patient.discharged' : 'patient.status_changed',
      category: 'Administrative Events',
      actor,
      organizationId: orgId,
      resourceType: 'PatientRecord',
      resourceId: existing.healthId,
      metadata: {
        previousStatus: existing.patientStatus,
        patientStatus,
      },
    });

    return { healthId: existing.healthId, patientStatus };
  }

  async provisionPatientAccount(
    actor: AuthContext,
    rawHealthId: string,
  ): Promise<{
    healthId: string;
    userId: string;
    loginId: string;
    temporaryPassword: string;
    mustChangePassword: true;
  }> {
    const orgId = this.assertOrgActor(actor, true);
    if (!this.accountsService) {
      throw new InternalServerErrorException('AccountsService is not available.');
    }

    const patient = await this.getPatientDetail(actor, rawHealthId);
    if (patient.patientStatus === 'discharged') {
      throw new BadRequestException('Cannot provision a login account for a discharged resident.');
    }

    const admin = getSupabaseAdminClient();

    // Prevent duplicate self-linked patient login accounts across both Clinical Zone and Identity Vault
    const [{ data: existingClinicalLink }, { data: existingSelfConsent }] = await Promise.all([
      admin
        .schema('clinical')
        .from('patient_records')
        .select('patient_user_id')
        .eq('org_id', orgId)
        .eq('health_id', patient.healthId)
        .maybeSingle(),
      admin
        .schema('identity_vault')
        .from('family_consents')
        .select('family_user_id')
        .eq('organization_id', orgId)
        .eq('health_id', patient.healthId)
        .eq('relationship', 'self')
        .maybeSingle(),
    ]);

    if (existingClinicalLink?.patient_user_id || existingSelfConsent) {
      throw new ConflictException(
        `A patient login account is already provisioned for ${patient.healthId}.`,
      );
    }

    const { data: residentRow, error: resErr } = await admin
      .schema('identity_vault')
      .from('resident_identities')
      .select('id')
      .eq('organization_id', orgId)
      .eq('health_id', patient.healthId)
      .maybeSingle();

    if (resErr || !residentRow) {
      throw new NotFoundException('Resident identity record not found for consent linking.');
    }

    const created = await this.accountsService.createAccount(actor, {
      accountType: 'patient',
      displayName: patient.fullLegalName,
      email: patient.email ?? undefined,
      mobileNumber: patient.mobileNumber ?? undefined,
      organizationId: orgId,
      preferredLocale: (patient.preferredLocale as Locale) ?? 'en',
      isActive: patient.patientStatus === 'active',
    });

    const cleanupProvisionedUser = async () => {
      await admin.schema('identity_vault').from('family_consents').delete().eq('family_user_id', created.userId).then(() => undefined, () => undefined);
      await admin.schema('identity_vault').from('staff_identities').delete().eq('user_id', created.userId).then(() => undefined, () => undefined);
      await admin.from('login_id_directory').delete().eq('user_id', created.userId).then(() => undefined, () => undefined);
      await admin.from('organization_members').delete().eq('user_id', created.userId).then(() => undefined, () => undefined);
      await admin.from('user_profiles').delete().eq('id', created.userId).then(() => undefined, () => undefined);
      await admin.auth.admin.deleteUser(created.userId).catch(() => undefined);
    };

    const { error: consentErr } = await admin
      .schema('identity_vault')
      .from('family_consents')
      .insert({
        organization_id: orgId,
        resident_vault_id: residentRow.id as string,
        health_id: patient.healthId,
        family_user_id: created.userId,
        relationship: 'self',
        consent_status: 'active',
        granted_by: actor.userId,
      });

    if (consentErr) {
      await cleanupProvisionedUser();
      throw new InternalServerErrorException(
        `Failed to link patient self-access consent: ${consentErr.message}`,
      );
    }

    const { error: linkClinicalErr } = await admin
      .schema('clinical')
      .from('patient_records')
      .update({ patient_user_id: created.userId })
      .eq('org_id', orgId)
      .eq('health_id', patient.healthId);

    if (linkClinicalErr) {
      await cleanupProvisionedUser();
      throw new InternalServerErrorException(
        `Failed to link patient user on clinical record: ${linkClinicalErr.message}`,
      );
    }

    await this.writeAuditEvent(admin, {
      eventType: 'patient.login_account_provisioned',
      category: 'Administrative Events',
      actor,
      organizationId: orgId,
      resourceType: 'PatientRecord',
      resourceId: patient.healthId,
      metadata: { loginId: created.loginId },
    });

    return {
      healthId: patient.healthId,
      userId: created.userId,
      loginId: created.loginId,
      temporaryPassword: created.temporaryPassword ?? '',
      mustChangePassword: true,
    };
  }

  private async resolvePatientLinkedUserId(orgId: string, healthId: string): Promise<string> {
    const admin = getSupabaseAdminClient();
    const { data: rec } = await admin
      .schema('clinical')
      .from('patient_records')
      .select('patient_user_id')
      .eq('org_id', orgId)
      .eq('health_id', healthId)
      .maybeSingle();

    if (rec?.patient_user_id) {
      return rec.patient_user_id as string;
    }

    const { data: consent } = await admin
      .schema('identity_vault')
      .from('family_consents')
      .select('family_user_id')
      .eq('organization_id', orgId)
      .eq('health_id', healthId)
      .eq('relationship', 'self')
      .maybeSingle();

    if (consent?.family_user_id) {
      return consent.family_user_id as string;
    }

    throw new NotFoundException(`No login account is provisioned for ${healthId}.`);
  }

  async setPatientAccountStatus(
    actor: AuthContext,
    rawHealthId: string,
    isActive: boolean,
  ): Promise<{ healthId: string; isActive: boolean }> {
    const orgId = this.assertOrgActor(actor, true);
    if (!this.accountsService) {
      throw new InternalServerErrorException('AccountsService is not available.');
    }
    const patient = await this.getPatientDetail(actor, rawHealthId);
    const linkedUserId = await this.resolvePatientLinkedUserId(orgId, patient.healthId);
    await this.accountsService.setAccountStatus(actor, linkedUserId, Boolean(isActive));
    return { healthId: patient.healthId, isActive: Boolean(isActive) };
  }

  async resetPatientAccountPassword(
    actor: AuthContext,
    rawHealthId: string,
  ): Promise<{
    healthId: string;
    loginId: string | null;
    temporaryPassword: string;
    mustChangePassword: true;
  }> {
    const orgId = this.assertOrgActor(actor, true);
    if (!this.accountsService) {
      throw new InternalServerErrorException('AccountsService is not available.');
    }
    const patient = await this.getPatientDetail(actor, rawHealthId);
    const linkedUserId = await this.resolvePatientLinkedUserId(orgId, patient.healthId);
    const resetResult = await this.accountsService.resetAccountPassword(actor, linkedUserId);
    return {
      healthId: patient.healthId,
      loginId: patient.loginId,
      temporaryPassword: resetResult.temporaryPassword,
      mustChangePassword: true,
    };
  }

  private async allocateUniqueHealthId(
    admin: ReturnType<typeof getSupabaseAdminClient>,
  ): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = generateHealthId();
      const { data } = await admin
        .schema('clinical')
        .from('patient_records')
        .select('health_id')
        .eq('health_id', candidate)
        .maybeSingle();
      if (!data) return candidate;
    }
    throw new ConflictException('Unable to allocate a unique Health ID. Please retry.');
  }

  private async writeAuditEvent(
    admin: ReturnType<typeof getSupabaseAdminClient>,
    params: {
      eventType: string;
      category: 'Administrative Events' | 'Security Events';
      actor: AuthContext;
      organizationId: string;
      resourceType: string;
      resourceId: string;
      metadata?: Record<string, string | number | boolean>;
    },
  ): Promise<void> {
    await admin
      .schema('audit')
      .from('audit_events')
      .insert({
        event_type: params.eventType,
        category: params.category,
        actor_id: params.actor.userId,
        actor_role: params.actor.role,
        organization_id: params.organizationId,
        resource_type: params.resourceType,
        resource_id: params.resourceId,
        outcome: 'Success',
        metadata: params.metadata ?? {},
      })
      .then(() => undefined, () => undefined);
  }
}
