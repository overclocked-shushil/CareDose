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
import {
  generateInternalEmail,
  generateLoginId,
  generateTemporaryPassword,
} from '../auth/login-id.service';
import { getSupabaseAdminClient } from '../auth/supabase-admin';
import {
  computeDutyStatusFromShift,
  computeShiftStatus,
  getZonedDateAndMinutes,
  type DutyStatusLabel,
} from '../org/shift-status';

export type StaffRole = 'registered_nurse' | 'senior_nurse' | 'caregiver' | 'nursing_assistant';
export type EmploymentStatus = 'active' | 'inactive' | 'on_leave';
export type VerificationStatus = 'pending' | 'verified' | 'rejected' | 'not_applicable';

export interface CreateStaffInput {
  // Personal
  fullName: string;
  dateOfBirth: string;
  mobileNumber: string;
  email: string;
  gender: string;
  residentialAddress: string;
  city: string;
  state: string;
  pinCode: string;
  // Employment
  staffRole: StaffRole;
  joiningDate: string;
  employmentStatus: EmploymentStatus;
  preferredLocale: Locale;
  assignedShift: string;
  emergencyContactName: string;
  emergencyContactMobile: string;
  emergencyContactRelationship: string;
  // Professional
  qualification: string;
  qualificationInstitution: string;
  qualificationCompletionYear: string;
  professionalRegistrationNumber?: string;
  registrationCouncil?: string;
  registrationState?: string;
  verificationStatus: VerificationStatus;
}

export interface UpdateStaffInput {
  fullName?: string;
  dateOfBirth?: string;
  mobileNumber?: string;
  email?: string;
  gender?: string;
  residentialAddress?: string;
  city?: string;
  state?: string;
  pinCode?: string;
  staffRole?: StaffRole;
  joiningDate?: string;
  preferredLocale?: Locale;
  assignedShift?: string;
  emergencyContactName?: string;
  emergencyContactMobile?: string;
  emergencyContactRelationship?: string;
  qualification?: string;
  qualificationInstitution?: string;
  qualificationCompletionYear?: string;
  professionalRegistrationNumber?: string;
  registrationCouncil?: string;
  registrationState?: string;
  verificationStatus?: VerificationStatus;
}

export interface StaffSummary {
  id: string;
  orgId: string;
  userId: string;
  employeeId: string;
  loginId: string;
  fullName: string;
  staffRole: StaffRole;
  employmentStatus: EmploymentStatus;
  joiningDate: string;
  preferredLocale: string;
  assignedShift: string;
  dutyStatus: DutyStatusLabel;
  verificationStatus: VerificationStatus;
  createdAt: string;
}

export interface StaffDetail extends StaffSummary {
  dateOfBirth: string | null;
  mobileNumber: string | null;
  email: string | null;
  gender: string | null;
  residentialAddress: string | null;
  city: string | null;
  state: string | null;
  pinCode: string | null;
  emergencyContactName: string | null;
  emergencyContactMobile: string | null;
  emergencyContactRelationship: string | null;
  qualification: string | null;
  qualificationInstitution: string | null;
  qualificationCompletionYear: string | null;
  professionalRegistrationNumber: string | null;
  registrationCouncil: string | null;
  registrationState: string | null;
  hasLoginAccount: boolean;
  accountStatus: 'active' | 'inactive' | null;
  mustChangePassword: boolean | null;
  shifts: Array<{
    id: string;
    shiftLabel: string;
    shiftStartHourIst: number;
    assignedUnit: string | null;
    status: string;
  }>;
}

export interface CreateStaffResponse extends StaffSummary {
  /** Returned once upon creation; never persisted or returned on subsequent reads. */
  temporaryPassword: string;
}

export interface StaffListResponse {
  items: StaffSummary[];
  total: number;
  page: number;
  pageSize: number;
  summary: {
    totalStaff: number;
    activeStaff: number;
    inactiveStaff: number;
    onLeaveStaff: number;
  };
}

const VALID_STAFF_ROLES = new Set<StaffRole>([
  'registered_nurse',
  'senior_nurse',
  'caregiver',
  'nursing_assistant',
]);
const VALID_EMPLOYMENT_STATUSES = new Set<EmploymentStatus>(['active', 'inactive', 'on_leave']);
const VALID_VERIFICATION_STATUSES = new Set<VerificationStatus>([
  'pending',
  'verified',
  'rejected',
  'not_applicable',
]);
const NURSING_ROLES = new Set<StaffRole>(['registered_nurse', 'senior_nurse']);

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

function parseShiftSpec(shiftLabel: string): {
  shiftWindow: 'morning_afternoon' | 'afternoon_night' | 'night_morning';
  timeRange: string;
} {
  const lower = shiftLabel.toLowerCase();
  if (lower.includes('afternoon') || lower.includes('14:00')) {
    return { shiftWindow: 'afternoon_night', timeRange: '14:00 – 21:00 IST' };
  }
  if (lower.includes('night') || lower.includes('21:00') || lower.includes('22:00')) {
    return { shiftWindow: 'night_morning', timeRange: '21:00 – 07:00 IST' };
  }
  return { shiftWindow: 'morning_afternoon', timeRange: '07:00 – 14:00 IST' };
}

function requireNonEmpty(value: string | undefined, label: string, minLen = 2): string {
  const trimmed = value?.trim() ?? '';
  if (trimmed.length < minLen) {
    throw new BadRequestException(`${label} must be at least ${minLen} characters.`);
  }
  return trimmed;
}

@Injectable()
export class StaffService {
  constructor(
    @Optional() private readonly accountsService?: AccountsService,
  ) {}

  private assertOrgAdmin(actor: AuthContext): string {
    if (actor.role !== 'org_admin') {
      throw new ForbiddenException('Only Organization Admins can manage organization staff.');
    }
    if (!actor.organizationId || actor.organizationId === 'platform') {
      throw new ForbiddenException('Missing organization context.');
    }
    return actor.organizationId;
  }

  async createStaff(actor: AuthContext, input: CreateStaffInput): Promise<CreateStaffResponse> {
    const orgId = this.assertOrgAdmin(actor);

    const fullName = requireNonEmpty(input.fullName, 'Full Legal Name');
    if (!isValidDateStr(input.dateOfBirth ?? '')) {
      throw new BadRequestException('Date of Birth must be a valid YYYY-MM-DD date.');
    }
    if (!isValidMobile(input.mobileNumber ?? '')) {
      throw new BadRequestException('Mobile Number must contain 10–15 digits.');
    }
    if (!isValidEmail(input.email ?? '')) {
      throw new BadRequestException('Please provide a valid Email Address.');
    }
    const gender = requireNonEmpty(input.gender, 'Gender', 1);
    const residentialAddress = requireNonEmpty(input.residentialAddress, 'Residential Address', 5);
    const city = requireNonEmpty(input.city, 'City');
    const state = requireNonEmpty(input.state, 'State');
    if (!isValidPinCode(input.pinCode ?? '')) {
      throw new BadRequestException('PIN Code must be a valid 6-digit code.');
    }

    if (!VALID_STAFF_ROLES.has(input.staffRole)) {
      throw new BadRequestException('Invalid Job Role.');
    }
    if (!isValidDateStr(input.joiningDate ?? '')) {
      throw new BadRequestException('Joining Date must be a valid YYYY-MM-DD date.');
    }
    if (!VALID_EMPLOYMENT_STATUSES.has(input.employmentStatus)) {
      throw new BadRequestException('Invalid Employment Status.');
    }
    if (!(SUPPORTED_LOCALES as readonly string[]).includes(input.preferredLocale)) {
      throw new BadRequestException('Preferred Language must be en, hi, or kn.');
    }
    const assignedShift = requireNonEmpty(input.assignedShift, 'Assigned Shift', 3);
    const emergencyContactName = requireNonEmpty(
      input.emergencyContactName,
      'Emergency Contact Name',
    );
    if (!isValidMobile(input.emergencyContactMobile ?? '')) {
      throw new BadRequestException('Emergency Contact Mobile Number must contain 10–15 digits.');
    }
    const emergencyContactRelationship = requireNonEmpty(
      input.emergencyContactRelationship,
      'Emergency Contact Relationship',
    );

    const qualification = requireNonEmpty(input.qualification, 'Highest Qualification');
    const qualificationInstitution = requireNonEmpty(
      input.qualificationInstitution,
      'Qualification Institution',
    );
    const qualificationCompletionYear = requireNonEmpty(
      input.qualificationCompletionYear,
      'Qualification Completion Year',
      4,
    );
    if (!/^\d{4}$/.test(qualificationCompletionYear)) {
      throw new BadRequestException('Qualification Completion Year must be a 4-digit year.');
    }

    const isNursing = NURSING_ROLES.has(input.staffRole);
    let professionalRegistrationNumber: string | null = null;
    let registrationCouncil: string | null = null;
    let registrationState: string | null = null;

    if (isNursing) {
      professionalRegistrationNumber = requireNonEmpty(
        input.professionalRegistrationNumber,
        'Professional Registration Number',
        3,
      );
      registrationCouncil = requireNonEmpty(input.registrationCouncil, 'Registration Council', 2);
      registrationState = requireNonEmpty(input.registrationState, 'Registration State', 2);
      if (
        !VALID_VERIFICATION_STATUSES.has(input.verificationStatus) ||
        input.verificationStatus === 'not_applicable'
      ) {
        throw new BadRequestException(
          'Nursing roles require verification status pending, verified, or rejected.',
        );
      }
    } else if (!VALID_VERIFICATION_STATUSES.has(input.verificationStatus)) {
      throw new BadRequestException('Invalid Verification Status.');
    }

    const admin = getSupabaseAdminClient();

    // Ensure organization is active
    const { data: orgRow, error: orgError } = await admin
      .from('organizations')
      .select('id, status')
      .eq('id', orgId)
      .maybeSingle();
    if (orgError || !orgRow) {
      throw new NotFoundException('Organization not found.');
    }
    if (orgRow.status !== 'active') {
      throw new BadRequestException('Staff can only be registered under an active organization.');
    }

    const encrypted = encryptVaultFields({
      email: input.email.trim().toLowerCase(),
      mobileNumber: input.mobileNumber.trim(),
      fullName,
      dob: input.dateOfBirth.trim(),
      gender,
      residentialAddress,
      city,
      state,
      pinCode: input.pinCode.trim(),
      emergencyContactName,
      emergencyContactMobile: input.emergencyContactMobile.trim(),
      emergencyContactRelationship,
      qualification,
      qualificationInstitution,
      qualificationCompletionYear,
      professionalRegistrationNumber,
      registrationCouncil,
      registrationState,
    });

    const employeeId = await this.allocateUniqueEmployeeId(admin, orgId);
    const loginId = await this.allocateUniqueNurseLoginId(admin);
    const internalEmail = generateInternalEmail();
    const temporaryPassword = generateTemporaryPassword(14);
    const isActiveAccount = input.employmentStatus === 'active';

    const { data: createdAuth, error: createAuthError } = await admin.auth.admin.createUser({
      email: internalEmail,
      password: temporaryPassword,
      email_confirm: true,
      user_metadata: {
        login_id: loginId,
        account_type: 'nurse_caregiver',
        organization_id: orgId,
      },
    });

    if (createAuthError || !createdAuth.user) {
      throw new InternalServerErrorException(
        `Failed to create Supabase Auth account: ${createAuthError?.message ?? 'unknown error'}`,
      );
    }

    const userId = createdAuth.user.id;
    let staffId: string | null = null;

    try {
      const { error: profileError } = await admin.from('user_profiles').insert({
        id: userId,
        display_name: fullName,
        preferred_locale: input.preferredLocale,
        login_id: loginId,
        account_type: 'nurse_caregiver',
        is_active: isActiveAccount,
        must_change_password: true,
      });
      if (profileError) {
        throw new Error(`user_profiles insert failed: ${profileError.message}`);
      }

      const { error: memberError } = await admin.from('organization_members').insert({
        organization_id: orgId,
        user_id: userId,
        role: 'nurse_caregiver',
        assigned_unit: assignedShift,
        status: isActiveAccount ? 'active' : 'inactive',
      });
      if (memberError) {
        throw new Error(`organization_members insert failed: ${memberError.message}`);
      }

      const { error: dirError } = await admin.from('login_id_directory').insert({
        login_id: loginId,
        user_id: userId,
        internal_email: internalEmail,
        account_type: 'nurse_caregiver',
        organization_id: orgId,
        created_by: actor.userId,
      });
      if (dirError) {
        throw new Error(`login_id_directory insert failed: ${dirError.message}`);
      }

      const { data: staffRow, error: staffError } = await admin
        .from('organization_staff')
        .insert({
          org_id: orgId,
          user_id: userId,
          employee_id: employeeId,
          staff_role: input.staffRole,
          employment_status: input.employmentStatus,
          joining_date: input.joiningDate.trim(),
          preferred_locale: input.preferredLocale,
          assigned_shift: assignedShift,
          verification_status: input.verificationStatus,
        })
        .select('id, created_at')
        .single();
      if (staffError || !staffRow) {
        throw new Error(`organization_staff insert failed: ${staffError?.message ?? 'unknown'}`);
      }
      staffId = staffRow.id as string;

      const { error: vaultError } = await admin
        .schema('identity_vault')
        .from('staff_identities')
        .insert({
          user_id: userId,
          staff_id: staffId,
          organization_id: orgId,
          email_enc: encrypted.encrypted.email,
          mobile_enc: encrypted.encrypted.mobileNumber,
          full_name_enc: encrypted.encrypted.fullName,
          dob_enc: encrypted.encrypted.dob,
          gender_enc: encrypted.encrypted.gender,
          residential_address_enc: encrypted.encrypted.residentialAddress,
          city_enc: encrypted.encrypted.city,
          state_enc: encrypted.encrypted.state,
          pin_code_enc: encrypted.encrypted.pinCode,
          emergency_contact_name_enc: encrypted.encrypted.emergencyContactName,
          emergency_contact_mobile_enc: encrypted.encrypted.emergencyContactMobile,
          emergency_contact_relationship_enc: encrypted.encrypted.emergencyContactRelationship,
          qualification_enc: encrypted.encrypted.qualification,
          qualification_institution_enc: encrypted.encrypted.qualificationInstitution,
          qualification_completion_year_enc: encrypted.encrypted.qualificationCompletionYear,
          professional_registration_number_enc: encrypted.encrypted.professionalRegistrationNumber,
          registration_council_enc: encrypted.encrypted.registrationCouncil,
          registration_state_enc: encrypted.encrypted.registrationState,
          verification_status: input.verificationStatus,
          dek_wrapped: encrypted.dekWrappedHex,
          encryption_key_id: encrypted.encryptionKeyId,
          encryption_key_version: encrypted.encryptionKeyVersion,
          encryption_alg: encrypted.encryptionAlg,
        });
      if (vaultError) {
        throw new Error(`identity_vault.staff_identities insert failed: ${vaultError.message}`);
      }

      // Connect nurse to Staff & Shifts operational schedule
      const shiftSpec = parseShiftSpec(assignedShift);
      const { error: shiftError } = await admin
        .schema('clinical')
        .from('staff_shifts')
        .insert({
          organization_id: orgId,
          user_id: userId,
          shift_name: assignedShift,
          shift_window: shiftSpec.shiftWindow,
          shift_date: new Date().toISOString().slice(0, 10),
          time_range: shiftSpec.timeRange,
          assigned_unit: 'General Care',
          status: input.employmentStatus === 'active' ? 'on_shift' : 'upcoming',
        });
      if (shiftError) {
        throw new Error(`clinical.staff_shifts insert failed: ${shiftError.message}`);
      }

      await this.writeAuditEvent(admin, {
        eventType: 'staff.registered',
        category: 'Administrative Events',
        actor,
        organizationId: orgId,
        resourceType: 'StaffMember',
        resourceId: staffId,
        metadata: {
          employeeId,
          loginId,
          staffRole: input.staffRole,
          employmentStatus: input.employmentStatus,
          verificationStatus: input.verificationStatus,
        },
      });

      return {
        id: staffId,
        orgId,
        userId,
        employeeId,
        loginId,
        fullName,
        staffRole: input.staffRole,
        employmentStatus: input.employmentStatus,
        joiningDate: input.joiningDate.trim(),
        preferredLocale: input.preferredLocale,
        assignedShift,
        dutyStatus: computeDutyStatusFromShift(assignedShift, {
          employmentStatus: input.employmentStatus,
          timezone: 'Asia/Kolkata',
        }),
        verificationStatus: input.verificationStatus,
        createdAt: staffRow.created_at as string,
        temporaryPassword,
      };
    } catch (err) {
      await admin
        .schema('clinical')
        .from('staff_shifts')
        .delete()
        .eq('user_id', userId)
        .eq('organization_id', orgId)
        .then(() => undefined, () => undefined);
      await admin
        .schema('identity_vault')
        .from('staff_identities')
        .delete()
        .eq('user_id', userId)
        .then(() => undefined, () => undefined);
      if (staffId) {
        await admin
          .from('organization_staff')
          .delete()
          .eq('id', staffId)
          .then(() => undefined, () => undefined);
      }
      await admin
        .from('login_id_directory')
        .delete()
        .eq('user_id', userId)
        .then(() => undefined, () => undefined);
      await admin
        .from('organization_members')
        .delete()
        .eq('user_id', userId)
        .then(() => undefined, () => undefined);
      await admin
        .from('user_profiles')
        .delete()
        .eq('id', userId)
        .then(() => undefined, () => undefined);
      await admin.auth.admin.deleteUser(userId).catch(() => undefined);

      throw new InternalServerErrorException(
        err instanceof Error ? err.message : 'Failed to register staff member.',
      );
    }
  }

  async listStaff(
    actor: AuthContext,
    filters?: {
      search?: string;
      role?: StaffRole;
      status?: EmploymentStatus;
      page?: number;
      pageSize?: number;
    },
  ): Promise<StaffListResponse> {
    const orgId = this.assertOrgAdmin(actor);
    const admin = getSupabaseAdminClient();

    const { data: orgRow } = await admin
      .schema('public')
      .from('organizations')
      .select('timezone')
      .eq('id', orgId)
      .maybeSingle();
    const timezone =
      ((orgRow as { timezone?: string } | null)?.timezone ?? 'Asia/Kolkata').trim() ||
      'Asia/Kolkata';
    const { dateStr: todayStr, yesterdayStr, minutes: nowMin } = getZonedDateAndMinutes(timezone);

    const [{ data: staffRows, error }, { data: shiftRows }] = await Promise.all([
      admin
        .from('organization_staff')
        .select(
          'id, org_id, user_id, employee_id, staff_role, employment_status, joining_date, preferred_locale, assigned_shift, verification_status, created_at, user_profiles!inner(display_name, login_id)',
        )
        .eq('org_id', orgId)
        .order('created_at', { ascending: false }),
      admin
        .schema('clinical')
        .from('staff_shifts')
        .select('user_id, shift_date, time_range, status')
        .eq('organization_id', orgId)
        .gte('shift_date', yesterdayStr)
        .not('user_id', 'is', null),
    ]);

    if (error) {
      throw new InternalServerErrorException(`Failed to list staff: ${error.message}`);
    }

    const activeShiftByUser = new Map<string, DutyStatusLabel>();
    for (const s of (shiftRows ?? []) as Array<{
      user_id: string | null;
      shift_date: string;
      time_range: string;
      status: string;
    }>) {
      if (!s.user_id) continue;
      const computed = computeShiftStatus(
        s.shift_date,
        s.time_range,
        true,
        s.status,
        todayStr,
        yesterdayStr,
        nowMin,
      );
      const label: DutyStatusLabel =
        computed === 'on_shift'
          ? 'On Shift'
          : computed === 'upcoming'
            ? 'Upcoming'
            : computed === 'completed'
              ? 'Completed'
              : 'Unassigned';
      const prev = activeShiftByUser.get(s.user_id);
      if (
        !prev ||
        label === 'On Shift' ||
        (label === 'Upcoming' && prev === 'Completed')
      ) {
        activeShiftByUser.set(s.user_id, label);
      }
    }

    type Row = {
      id: string;
      org_id: string;
      user_id: string;
      employee_id: string;
      staff_role: StaffRole;
      employment_status: EmploymentStatus;
      joining_date: string;
      preferred_locale: string;
      assigned_shift: string;
      verification_status: VerificationStatus;
      created_at: string;
      user_profiles:
        | { display_name: string; login_id: string | null }
        | Array<{ display_name: string; login_id: string | null }>;
    };

    const allItems: StaffSummary[] = ((staffRows ?? []) as unknown as Row[]).map((r) => {
      const profile = Array.isArray(r.user_profiles) ? r.user_profiles[0] : r.user_profiles;
      const dutyStatus: DutyStatusLabel =
        r.employment_status !== 'active'
          ? 'Unassigned'
          : activeShiftByUser.get(r.user_id) ??
            computeDutyStatusFromShift(r.assigned_shift, {
              employmentStatus: r.employment_status,
              timezone,
            });
      return {
        id: r.id,
        orgId: r.org_id,
        userId: r.user_id,
        employeeId: r.employee_id,
        loginId: profile?.login_id ?? '—',
        fullName: profile?.display_name ?? r.employee_id,
        staffRole: r.staff_role,
        employmentStatus: r.employment_status,
        joiningDate: r.joining_date,
        preferredLocale: r.preferred_locale,
        assignedShift: r.assigned_shift,
        dutyStatus,
        verificationStatus: r.verification_status,
        createdAt: r.created_at,
      };
    });

    const summary = {
      totalStaff: allItems.length,
      activeStaff: allItems.filter((i) => i.employmentStatus === 'active').length,
      inactiveStaff: allItems.filter((i) => i.employmentStatus === 'inactive').length,
      onLeaveStaff: allItems.filter((i) => i.employmentStatus === 'on_leave').length,
    };

    const q = filters?.search?.trim().toLowerCase() ?? '';
    const filtered = allItems.filter((item) => {
      if (filters?.role && VALID_STAFF_ROLES.has(filters.role) && item.staffRole !== filters.role) {
        return false;
      }
      if (
        filters?.status &&
        VALID_EMPLOYMENT_STATUSES.has(filters.status) &&
        item.employmentStatus !== filters.status
      ) {
        return false;
      }
      if (q) {
        const matches =
          item.fullName.toLowerCase().includes(q) ||
          item.loginId.toLowerCase().includes(q) ||
          item.employeeId.toLowerCase().includes(q);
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

  async getStaffDetail(actor: AuthContext, staffId: string): Promise<StaffDetail> {
    const orgId = this.assertOrgAdmin(actor);
    const admin = getSupabaseAdminClient();

    const { data: row, error } = await admin
      .from('organization_staff')
      .select(
        'id, org_id, user_id, employee_id, staff_role, employment_status, joining_date, preferred_locale, assigned_shift, verification_status, created_at, user_profiles!inner(display_name, login_id, is_active, must_change_password)',
      )
      .eq('id', staffId)
      .eq('org_id', orgId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Failed to load staff detail: ${error.message}`);
    }
    if (!row) {
      throw new NotFoundException('Staff member not found.');
    }

    const profile = Array.isArray(row.user_profiles) ? row.user_profiles[0] : row.user_profiles;

    const { data: vault } = await admin
      .schema('identity_vault')
      .from('staff_identities')
      .select('*')
      .eq('user_id', row.user_id as string)
      .maybeSingle();

    let decrypted: Record<string, string | null> = {};
    if (vault?.dek_wrapped) {
      decrypted = decryptVaultFields(
        {
          email: vault.email_enc,
          mobileNumber: vault.mobile_enc,
          fullName: vault.full_name_enc,
          dob: vault.dob_enc,
          gender: vault.gender_enc,
          residentialAddress: vault.residential_address_enc,
          city: vault.city_enc,
          state: vault.state_enc,
          pinCode: vault.pin_code_enc,
          emergencyContactName: vault.emergency_contact_name_enc,
          emergencyContactMobile: vault.emergency_contact_mobile_enc,
          emergencyContactRelationship: vault.emergency_contact_relationship_enc,
          qualification: vault.qualification_enc,
          qualificationInstitution: vault.qualification_institution_enc,
          qualificationCompletionYear: vault.qualification_completion_year_enc,
          professionalRegistrationNumber: vault.professional_registration_number_enc,
          registrationCouncil: vault.registration_council_enc,
          registrationState: vault.registration_state_enc,
        },
        vault.dek_wrapped as string,
      );
    }

    const { data: shiftRows } = await admin
      .schema('clinical')
      .from('staff_shifts')
      .select('id, shift_name, time_range, assigned_unit, status')
      .eq('organization_id', orgId)
      .eq('user_id', row.user_id as string);

    const loginId = (profile?.login_id as string | null) ?? null;
    const hasLoginAccount = Boolean(row.user_id && loginId);
    let accountStatus: 'active' | 'inactive' | null = null;
    let mustChangePassword: boolean | null = null;

    if (hasLoginAccount) {
      const { data: memberRow } = await admin
        .from('organization_members')
        .select('status')
        .eq('organization_id', orgId)
        .eq('user_id', row.user_id as string)
        .maybeSingle();

      const profileActive = Boolean(profile?.is_active);
      const memberActive = !memberRow || memberRow.status === 'active';
      accountStatus = profileActive && memberActive ? 'active' : 'inactive';
      mustChangePassword =
        typeof profile?.must_change_password === 'boolean'
          ? profile.must_change_password
          : null;
    }

    return {
      id: row.id as string,
      orgId: row.org_id as string,
      userId: row.user_id as string,
      employeeId: row.employee_id as string,
      loginId: loginId ?? '—',
      fullName: decrypted.fullName ?? (profile?.display_name as string) ?? (row.employee_id as string),
      staffRole: row.staff_role as StaffRole,
      employmentStatus: row.employment_status as EmploymentStatus,
      joiningDate: row.joining_date as string,
      preferredLocale: row.preferred_locale as string,
      assignedShift: row.assigned_shift as string,
      dutyStatus: computeDutyStatusFromShift(row.assigned_shift as string, {
        employmentStatus: row.employment_status as string,
        timezone: 'Asia/Kolkata',
      }),
      verificationStatus: row.verification_status as VerificationStatus,
      createdAt: row.created_at as string,
      dateOfBirth: decrypted.dob ?? null,
      mobileNumber: decrypted.mobileNumber ?? null,
      email: decrypted.email ?? null,
      gender: decrypted.gender ?? null,
      residentialAddress: decrypted.residentialAddress ?? null,
      city: decrypted.city ?? null,
      state: decrypted.state ?? null,
      pinCode: decrypted.pinCode ?? null,
      emergencyContactName: decrypted.emergencyContactName ?? null,
      emergencyContactMobile: decrypted.emergencyContactMobile ?? null,
      emergencyContactRelationship: decrypted.emergencyContactRelationship ?? null,
      qualification: decrypted.qualification ?? null,
      qualificationInstitution: decrypted.qualificationInstitution ?? null,
      qualificationCompletionYear: decrypted.qualificationCompletionYear ?? null,
      professionalRegistrationNumber: decrypted.professionalRegistrationNumber ?? null,
      registrationCouncil: decrypted.registrationCouncil ?? null,
      registrationState: decrypted.registrationState ?? null,
      hasLoginAccount,
      accountStatus,
      mustChangePassword,
      shifts: (shiftRows ?? []).map((s) => ({
        id: s.id as string,
        shiftLabel: `${s.shift_name as string} (${s.time_range as string})`,
        shiftStartHourIst: parseShiftSpec(s.shift_name as string).shiftWindow === 'afternoon_night' ? 14 : parseShiftSpec(s.shift_name as string).shiftWindow === 'night_morning' ? 21 : 7,
        assignedUnit: (s.assigned_unit as string | null) ?? null,
        status: s.status as string,
      })),
    };
  }

  async updateStaff(
    actor: AuthContext,
    staffId: string,
    input: UpdateStaffInput,
  ): Promise<StaffDetail> {
    const orgId = this.assertOrgAdmin(actor);
    const existing = await this.getStaffDetail(actor, staffId);
    const admin = getSupabaseAdminClient();

    const nextRole = input.staffRole ?? existing.staffRole;
    if (!VALID_STAFF_ROLES.has(nextRole)) {
      throw new BadRequestException('Invalid Job Role.');
    }

    const nextVerification = input.verificationStatus ?? existing.verificationStatus;
    if (!VALID_VERIFICATION_STATUSES.has(nextVerification)) {
      throw new BadRequestException('Invalid Verification Status.');
    }
    if (NURSING_ROLES.has(nextRole) && nextVerification === 'not_applicable') {
      throw new BadRequestException(
        'Nursing roles require verification status pending, verified, or rejected.',
      );
    }

    const nextLocale = (input.preferredLocale ?? existing.preferredLocale) as Locale;
    if (!(SUPPORTED_LOCALES as readonly string[]).includes(nextLocale)) {
      throw new BadRequestException('Invalid Preferred Language.');
    }

    const nextFullName = input.fullName ? requireNonEmpty(input.fullName, 'Full Legal Name') : existing.fullName;
    const nextEmail = input.email !== undefined ? input.email.trim().toLowerCase() : (existing.email ?? '');
    if (!isValidEmail(nextEmail)) {
      throw new BadRequestException('Please provide a valid Email Address.');
    }
    const nextMobile =
      input.mobileNumber !== undefined ? input.mobileNumber.trim() : (existing.mobileNumber ?? '');
    if (!isValidMobile(nextMobile)) {
      throw new BadRequestException('Mobile Number must contain 10–15 digits.');
    }

    const nextShift = input.assignedShift
      ? requireNonEmpty(input.assignedShift, 'Assigned Shift', 3)
      : existing.assignedShift;
    const nextJoiningDate = input.joiningDate ?? existing.joiningDate;
    if (!isValidDateStr(nextJoiningDate)) {
      throw new BadRequestException('Joining Date must be YYYY-MM-DD.');
    }

    const isNursing = NURSING_ROLES.has(nextRole);
    const nextRegNum = isNursing
      ? requireNonEmpty(
          input.professionalRegistrationNumber ?? existing.professionalRegistrationNumber ?? undefined,
          'Professional Registration Number',
          3,
        )
      : null;
    const nextRegCouncil = isNursing
      ? requireNonEmpty(
          input.registrationCouncil ?? existing.registrationCouncil ?? undefined,
          'Registration Council',
          2,
        )
      : null;
    const nextRegState = isNursing
      ? requireNonEmpty(
          input.registrationState ?? existing.registrationState ?? undefined,
          'Registration State',
          2,
        )
      : null;

    const encrypted = encryptVaultFields({
      email: nextEmail,
      mobileNumber: nextMobile,
      fullName: nextFullName,
      dob: input.dateOfBirth ?? existing.dateOfBirth ?? '',
      gender: input.gender ?? existing.gender ?? '',
      residentialAddress: input.residentialAddress ?? existing.residentialAddress ?? '',
      city: input.city ?? existing.city ?? '',
      state: input.state ?? existing.state ?? '',
      pinCode: input.pinCode ?? existing.pinCode ?? '',
      emergencyContactName: input.emergencyContactName ?? existing.emergencyContactName ?? '',
      emergencyContactMobile:
        input.emergencyContactMobile ?? existing.emergencyContactMobile ?? '',
      emergencyContactRelationship:
        input.emergencyContactRelationship ?? existing.emergencyContactRelationship ?? '',
      qualification: input.qualification ?? existing.qualification ?? '',
      qualificationInstitution:
        input.qualificationInstitution ?? existing.qualificationInstitution ?? '',
      qualificationCompletionYear:
        input.qualificationCompletionYear ?? existing.qualificationCompletionYear ?? '',
      professionalRegistrationNumber: nextRegNum,
      registrationCouncil: nextRegCouncil,
      registrationState: nextRegState,
    });

    const { error: staffErr } = await admin
      .from('organization_staff')
      .update({
        staff_role: nextRole,
        joining_date: nextJoiningDate,
        preferred_locale: nextLocale,
        assigned_shift: nextShift,
        verification_status: nextVerification,
      })
      .eq('id', staffId)
      .eq('org_id', orgId);

    if (staffErr) {
      throw new InternalServerErrorException(`Failed to update staff: ${staffErr.message}`);
    }

    await admin
      .from('user_profiles')
      .update({ display_name: nextFullName, preferred_locale: nextLocale })
      .eq('id', existing.userId);

    await admin
      .schema('identity_vault')
      .from('staff_identities')
      .update({
        email_enc: encrypted.encrypted.email,
        mobile_enc: encrypted.encrypted.mobileNumber,
        full_name_enc: encrypted.encrypted.fullName,
        dob_enc: encrypted.encrypted.dob,
        gender_enc: encrypted.encrypted.gender,
        residential_address_enc: encrypted.encrypted.residentialAddress,
        city_enc: encrypted.encrypted.city,
        state_enc: encrypted.encrypted.state,
        pin_code_enc: encrypted.encrypted.pinCode,
        emergency_contact_name_enc: encrypted.encrypted.emergencyContactName,
        emergency_contact_mobile_enc: encrypted.encrypted.emergencyContactMobile,
        emergency_contact_relationship_enc: encrypted.encrypted.emergencyContactRelationship,
        qualification_enc: encrypted.encrypted.qualification,
        qualification_institution_enc: encrypted.encrypted.qualificationInstitution,
        qualification_completion_year_enc: encrypted.encrypted.qualificationCompletionYear,
        professional_registration_number_enc: encrypted.encrypted.professionalRegistrationNumber,
        registration_council_enc: encrypted.encrypted.registrationCouncil,
        registration_state_enc: encrypted.encrypted.registrationState,
        verification_status: nextVerification,
        dek_wrapped: encrypted.dekWrappedHex,
        encryption_key_id: encrypted.encryptionKeyId,
        encryption_key_version: encrypted.encryptionKeyVersion,
      })
      .eq('user_id', existing.userId);

    const nextShiftSpec = parseShiftSpec(nextShift);
    await admin
      .schema('clinical')
      .from('staff_shifts')
      .update({
        shift_name: nextShift,
        shift_window: nextShiftSpec.shiftWindow,
        time_range: nextShiftSpec.timeRange,
      })
      .eq('organization_id', orgId)
      .eq('user_id', existing.userId);

    if (nextVerification !== existing.verificationStatus) {
      await this.writeAuditEvent(admin, {
        eventType: 'staff.verification_updated',
        category: 'Administrative Events',
        actor,
        organizationId: orgId,
        resourceType: 'StaffMember',
        resourceId: staffId,
        metadata: {
          previousStatus: existing.verificationStatus,
          nextStatus: nextVerification,
        },
      });
    } else {
      await this.writeAuditEvent(admin, {
        eventType: 'staff.updated',
        category: 'Administrative Events',
        actor,
        organizationId: orgId,
        resourceType: 'StaffMember',
        resourceId: staffId,
        metadata: { staffRole: nextRole },
      });
    }

    return this.getStaffDetail(actor, staffId);
  }

  async setStaffStatus(
    actor: AuthContext,
    staffId: string,
    employmentStatus: EmploymentStatus,
  ): Promise<{ id: string; employmentStatus: EmploymentStatus }> {
    const orgId = this.assertOrgAdmin(actor);
    if (!VALID_EMPLOYMENT_STATUSES.has(employmentStatus)) {
      throw new BadRequestException('Employment status must be active, inactive, or on_leave.');
    }

    const existing = await this.getStaffDetail(actor, staffId);
    const admin = getSupabaseAdminClient();
    const isActive = employmentStatus === 'active';

    const { error } = await admin
      .from('organization_staff')
      .update({ employment_status: employmentStatus })
      .eq('id', staffId)
      .eq('org_id', orgId);

    if (error) {
      throw new InternalServerErrorException(`Failed to update staff status: ${error.message}`);
    }

    await admin.from('user_profiles').update({ is_active: isActive }).eq('id', existing.userId);
    await admin
      .from('organization_members')
      .update({ status: isActive ? 'active' : 'inactive' })
      .eq('user_id', existing.userId)
      .eq('organization_id', orgId);
    await admin
      .schema('clinical')
      .from('staff_shifts')
      .update({ status: isActive ? 'on_shift' : 'unassigned' })
      .eq('organization_id', orgId)
      .eq('user_id', existing.userId);

    await this.writeAuditEvent(admin, {
      eventType: isActive ? 'staff.activated' : 'staff.status_changed',
      category: 'Administrative Events',
      actor,
      organizationId: orgId,
      resourceType: 'StaffMember',
      resourceId: staffId,
      metadata: {
        previousStatus: existing.employmentStatus,
        employmentStatus,
      },
    });

    return { id: staffId, employmentStatus };
  }

  async provisionStaffAccount(
    actor: AuthContext,
    staffId: string,
  ): Promise<{
    staffId: string;
    userId: string;
    loginId: string;
    temporaryPassword: string;
  }> {
    const orgId = this.assertOrgAdmin(actor);
    if (!this.accountsService) {
      throw new InternalServerErrorException('Account provisioning service is unavailable.');
    }

    const admin = getSupabaseAdminClient();
    const { data: staff, error } = await admin
      .from('organization_staff')
      .select('id, org_id, user_id, employee_id, preferred_locale')
      .eq('id', staffId)
      .eq('org_id', orgId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Failed to load staff record: ${error.message}`);
    }
    if (!staff) {
      throw new NotFoundException('Staff member not found.');
    }

    if (staff.user_id) {
      const { data: existingProfile } = await admin
        .from('user_profiles')
        .select('id, login_id')
        .eq('id', staff.user_id as string)
        .maybeSingle();

      if (existingProfile?.login_id) {
        throw new ConflictException(
          `A nurse login account (${existingProfile.login_id as string}) is already provisioned for this staff member.`,
        );
      }
    }

    let displayName = (staff.employee_id as string) || 'Nurse';
    let email: string | undefined;
    let mobileNumber: string | undefined;

    if (staff.user_id) {
      const { data: vault } = await admin
        .schema('identity_vault')
        .from('staff_identities')
        .select('dek_wrapped, full_name_enc, email_enc, mobile_enc')
        .eq('user_id', staff.user_id as string)
        .maybeSingle();

      if (vault?.dek_wrapped) {
        const decrypted = decryptVaultFields(
          {
            fullName: vault.full_name_enc,
            email: vault.email_enc,
            mobileNumber: vault.mobile_enc,
          },
          vault.dek_wrapped as string,
        );
        if (decrypted.fullName) displayName = decrypted.fullName;
        if (decrypted.email) email = decrypted.email;
        if (decrypted.mobileNumber) mobileNumber = decrypted.mobileNumber;
      }
    }

    const preferredLocale: Locale = SUPPORTED_LOCALES.includes(staff.preferred_locale as Locale)
      ? (staff.preferred_locale as Locale)
      : 'en';

    const created = await this.accountsService.createAccount(actor, {
      accountType: 'nurse_caregiver',
      displayName,
      email,
      mobileNumber,
      organizationId: orgId,
      preferredLocale,
      isActive: true,
    });

    if (staff.user_id !== created.userId) {
      await admin
        .from('organization_staff')
        .update({ user_id: created.userId })
        .eq('id', staffId)
        .eq('org_id', orgId);
    }

    await this.writeAuditEvent(admin, {
      eventType: 'STAFF_LOGIN_ACCOUNT_PROVISIONED',
      category: 'Security Events',
      actor,
      organizationId: orgId,
      resourceType: 'organization_staff',
      resourceId: staffId,
      metadata: {
        targetUserId: created.userId,
        loginId: created.loginId,
      },
    });

    return {
      staffId,
      userId: created.userId,
      loginId: created.loginId,
      temporaryPassword: created.temporaryPassword ?? '',
    };
  }

  async setStaffAccountStatus(
    actor: AuthContext,
    staffId: string,
    isActive: boolean,
  ): Promise<{
    staffId: string;
    userId: string;
    accountStatus: 'active' | 'inactive';
  }> {
    const orgId = this.assertOrgAdmin(actor);
    if (typeof isActive !== 'boolean') {
      throw new BadRequestException('isActive must be a boolean.');
    }
    if (!this.accountsService) {
      throw new InternalServerErrorException('Account management service is unavailable.');
    }

    const admin = getSupabaseAdminClient();
    const { data: staff, error } = await admin
      .from('organization_staff')
      .select('id, org_id, user_id')
      .eq('id', staffId)
      .eq('org_id', orgId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Failed to load staff record: ${error.message}`);
    }
    if (!staff) {
      throw new NotFoundException('Staff member not found.');
    }
    if (!staff.user_id) {
      throw new NotFoundException('No login account is provisioned for this staff member.');
    }

    const { data: profile } = await admin
      .from('user_profiles')
      .select('login_id')
      .eq('id', staff.user_id as string)
      .maybeSingle();

    if (!profile?.login_id) {
      throw new NotFoundException('No login account is provisioned for this staff member.');
    }

    const result = await this.accountsService.setAccountStatus(
      actor,
      staff.user_id as string,
      isActive,
    );

    await this.writeAuditEvent(admin, {
      eventType: 'STAFF_LOGIN_ACCOUNT_STATUS_UPDATED',
      category: 'Security Events',
      actor,
      organizationId: orgId,
      resourceType: 'organization_staff',
      resourceId: staffId,
      metadata: {
        targetUserId: result.userId,
        isActive: result.isActive,
      },
    });

    return {
      staffId,
      userId: result.userId,
      accountStatus: result.isActive ? 'active' : 'inactive',
    };
  }

  async resetStaffAccountPassword(
    actor: AuthContext,
    staffId: string,
  ): Promise<{
    staffId: string;
    userId: string;
    loginId: string;
    temporaryPassword: string;
  }> {
    const orgId = this.assertOrgAdmin(actor);
    if (!this.accountsService) {
      throw new InternalServerErrorException('Account management service is unavailable.');
    }

    const admin = getSupabaseAdminClient();
    const { data: staff, error } = await admin
      .from('organization_staff')
      .select('id, org_id, user_id')
      .eq('id', staffId)
      .eq('org_id', orgId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Failed to load staff record: ${error.message}`);
    }
    if (!staff) {
      throw new NotFoundException('Staff member not found.');
    }
    if (!staff.user_id) {
      throw new NotFoundException('No login account is provisioned for this staff member.');
    }

    const { data: profile } = await admin
      .from('user_profiles')
      .select('login_id')
      .eq('id', staff.user_id as string)
      .maybeSingle();

    if (!profile?.login_id) {
      throw new NotFoundException('No login account is provisioned for this staff member.');
    }

    const reset = await this.accountsService.resetAccountPassword(actor, staff.user_id as string);

    return {
      staffId,
      userId: reset.userId,
      loginId: profile.login_id as string,
      temporaryPassword: reset.temporaryPassword,
    };
  }

  private async allocateUniqueEmployeeId(
    admin: ReturnType<typeof getSupabaseAdminClient>,
    orgId: string,
  ): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = `EMP-${randomBytes(3).toString('hex').toUpperCase()}`;
      const { data } = await admin
        .from('organization_staff')
        .select('id')
        .eq('org_id', orgId)
        .eq('employee_id', candidate)
        .maybeSingle();
      if (!data) return candidate;
    }
    throw new ConflictException('Unable to allocate a unique Employee ID. Please retry.');
  }

  private async allocateUniqueNurseLoginId(
    admin: ReturnType<typeof getSupabaseAdminClient>,
  ): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = generateLoginId('nurse_caregiver');
      const { data } = await admin
        .from('login_id_directory')
        .select('login_id')
        .eq('login_id', candidate)
        .maybeSingle();
      if (!data) return candidate;
    }
    throw new ConflictException('Unable to allocate a unique Nurse Login ID. Please retry.');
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
