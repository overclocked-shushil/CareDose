import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import {
  ACCOUNT_TYPES,
  canCreateAccountType,
  canManageTargetAccount,
  mapAccountTypeToUserRole,
  SUPPORTED_LOCALES,
  type AccountType,
  type Locale,
  type UserRole,
} from '@caredose/shared';
import type { AuthContext } from './auth-context';
import { decryptStaffContact, encryptStaffContact } from './identity-vault.crypto';
import {
  generateInternalEmail,
  generateLoginId,
  generateTemporaryPassword,
} from './login-id.service';
import { getSupabaseAdminClient } from './supabase-admin';

export interface CreateAccountInput {
  accountType: AccountType;
  displayName: string;
  email?: string;
  mobileNumber?: string;
  password?: string;
  organizationId?: string;
  preferredLocale?: Locale;
  assignedUnit?: string;
  isActive?: boolean;
  isPrimaryAdmin?: boolean;
}

export interface UpdateAccountInput {
  displayName?: string;
  email?: string;
  mobileNumber?: string;
  preferredLocale?: Locale;
  organizationId?: string;
}

export interface ManagedAccountSummary {
  userId: string;
  loginId: string;
  accountType: AccountType;
  role: UserRole;
  organizationId: string | null;
  organizationName: string | null;
  displayName: string;
  email: string | null;
  mobileNumber: string | null;
  preferredLocale: string;
  isActive: boolean;
  mustChangePassword: boolean;
  createdAt: string;
}

export interface CreateAccountResponse extends ManagedAccountSummary {
  /** Returned exactly once upon creation; never persisted or returned on subsequent reads. */
  temporaryPassword?: string;
}

function isAccountType(value: unknown): value is AccountType {
  return typeof value === 'string' && (ACCOUNT_TYPES as readonly string[]).includes(value);
}

function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidMobile(mobile: string): boolean {
  const digits = mobile.replace(/[^0-9]/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

@Injectable()
export class AccountsService {
  async createAccount(
    actor: AuthContext,
    input: CreateAccountInput,
  ): Promise<CreateAccountResponse> {
    if (!isAccountType(input.accountType)) {
      throw new BadRequestException('Invalid accountType.');
    }

    if (!canCreateAccountType(actor.role, input.accountType)) {
      throw new ForbiddenException(
        `Role ${actor.role} is not permitted to create ${input.accountType} accounts.`,
      );
    }

    const displayName = input.displayName?.trim();
    if (!displayName || displayName.length < 2) {
      throw new BadRequestException('displayName must be at least 2 characters.');
    }

    const email = input.email?.trim() || null;
    const mobileNumber = input.mobileNumber?.trim() || null;

    if (input.accountType === 'org_admin') {
      if (!email || !isValidEmail(email)) {
        throw new BadRequestException('A valid email address is required for Organization Admin.');
      }
      if (!mobileNumber || !isValidMobile(mobileNumber)) {
        throw new BadRequestException('A valid mobile number is required for Organization Admin.');
      }
    }

    const isBackendTempPassword = input.accountType === 'org_admin' || !input.password;
    const effectivePassword = isBackendTempPassword
      ? generateTemporaryPassword(14)
      : (input.password as string);

    if (effectivePassword.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters.');
    }

    const preferredLocale: Locale = isLocale(input.preferredLocale) ? input.preferredLocale : 'en';
    const isActive = input.isActive !== undefined ? Boolean(input.isActive) : true;

    let targetOrganizationId: string;
    if (actor.role === 'super_admin') {
      if (!input.organizationId?.trim()) {
        throw new BadRequestException('organizationId is required when creating an Org Admin.');
      }
      targetOrganizationId = input.organizationId.trim();
    } else {
      if (input.organizationId && input.organizationId.trim() !== actor.organizationId) {
        throw new ForbiddenException(
          'Organization Admins can only create accounts within their own organization.',
        );
      }
      targetOrganizationId = actor.organizationId;
    }

    const admin = getSupabaseAdminClient();

    // 2. Validate organization exists and is eligible
    const { data: orgRow, error: orgError } = await admin
      .from('organizations')
      .select('id, name, status')
      .eq('id', targetOrganizationId)
      .maybeSingle();

    if (orgError) {
      throw new InternalServerErrorException(`Failed to verify organization: ${orgError.message}`);
    }
    if (!orgRow) {
      throw new BadRequestException('Selected organization does not exist.');
    }
    if (orgRow.status === 'suspended' || orgRow.status === 'deactivated') {
      throw new BadRequestException(
        `Cannot assign admin to organization with status ${String(orgRow.status)}.`,
      );
    }

    // 3. Generate unique Login ID and internal Auth email
    const loginId = await this.allocateUniqueLoginId(admin, input.accountType);
    const internalEmail = generateInternalEmail();
    const mappedRole = mapAccountTypeToUserRole(input.accountType);

    // 4. Create Supabase Auth user
    const { data: created, error: createUserError } = await admin.auth.admin.createUser({
      email: internalEmail,
      password: effectivePassword,
      email_confirm: true,
      user_metadata: {
        login_id: loginId,
        account_type: input.accountType,
        display_name: displayName,
      },
    });

    if (createUserError || !created.user) {
      throw new InternalServerErrorException(
        createUserError?.message ?? 'Failed to create authentication user.',
      );
    }

    const userId = created.user.id;

    // 5-8. Persist profile, membership, login_id_directory, encrypted Identity Vault, and audit
    try {
      const { error: profileError } = await admin.from('user_profiles').insert({
        id: userId,
        display_name: displayName,
        preferred_locale: preferredLocale,
        login_id: loginId,
        account_type: input.accountType,
        is_active: isActive,
        must_change_password: true,
      });

      if (profileError) {
        throw new Error(`user_profiles insert failed: ${profileError.message}`);
      }

      const { error: memberError } = await admin.from('organization_members').insert({
        organization_id: targetOrganizationId,
        user_id: userId,
        role: mappedRole,
        assigned_unit: input.assignedUnit?.trim() || null,
        status: isActive ? 'active' : 'inactive',
        is_primary_admin: Boolean(input.isPrimaryAdmin),
      });

      if (memberError) {
        throw new Error(`organization_members insert failed: ${memberError.message}`);
      }

      const { error: dirError } = await admin.from('login_id_directory').insert({
        login_id: loginId,
        user_id: userId,
        internal_email: internalEmail,
        account_type: input.accountType,
        organization_id: targetOrganizationId,
        created_by: actor.userId,
      });

      if (dirError) {
        throw new Error(`login_id_directory insert failed: ${dirError.message}`);
      }

      if (email || mobileNumber) {
        const encrypted = encryptStaffContact({ email, mobileNumber });
        const { error: vaultError } = await admin
          .schema('identity_vault')
          .from('staff_identities')
          .insert({
            user_id: userId,
            organization_id: targetOrganizationId,
            email_enc: encrypted.emailEncHex,
            mobile_enc: encrypted.mobileEncHex,
            dek_wrapped: encrypted.dekWrappedHex,
            encryption_key_id: encrypted.encryptionKeyId,
            encryption_key_version: encrypted.encryptionKeyVersion,
            encryption_alg: encrypted.encryptionAlg,
          });

        if (vaultError) {
          throw new Error(`identity_vault.staff_identities insert failed: ${vaultError.message}`);
        }
      }

      await this.writeAuditEvent(admin, {
        eventType: `${input.accountType}.created`,
        category: 'Administrative Events',
        actor,
        organizationId: targetOrganizationId,
        resourceId: userId,
        metadata: {
          loginId,
          accountType: input.accountType,
          isActive,
        },
      });

      return {
        userId,
        loginId,
        accountType: input.accountType,
        role: mappedRole,
        organizationId: targetOrganizationId,
        organizationName: (orgRow.name as string) ?? null,
        displayName,
        email,
        mobileNumber,
        preferredLocale,
        isActive,
        mustChangePassword: true,
        createdAt: created.user.created_at,
        temporaryPassword: effectivePassword,
      };
    } catch (err) {
      // Safe compensating cleanup of any partially provisioned records
      await admin
        .schema('identity_vault')
        .from('staff_identities')
        .delete()
        .eq('user_id', userId)
        .then(() => undefined, () => undefined);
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
        err instanceof Error ? err.message : 'Failed to provision account records.',
      );
    }
  }

  async listManagedAccounts(
    actor: AuthContext,
    filters?: {
      organizationId?: string;
      accountType?: AccountType;
      status?: 'active' | 'inactive' | 'pending';
      search?: string;
    },
  ): Promise<ManagedAccountSummary[]> {
    if (actor.role !== 'super_admin' && actor.role !== 'org_admin') {
      throw new ForbiddenException('Insufficient permissions to list accounts.');
    }

    const admin = getSupabaseAdminClient();
    let query = admin
      .from('login_id_directory')
      .select(
        'login_id, user_id, account_type, organization_id, created_at, user_profiles!inner(display_name, preferred_locale, is_active, must_change_password), organizations(name)',
      )
      .neq('account_type', 'super_admin')
      .order('created_at', { ascending: false });

    if (actor.role === 'org_admin') {
      query = query
        .eq('organization_id', actor.organizationId)
        .in('account_type', ['nurse_caregiver', 'patient', 'family']);
    } else {
      if (filters?.organizationId?.trim()) {
        query = query.eq('organization_id', filters.organizationId.trim());
      }
      if (filters?.accountType && isAccountType(filters.accountType)) {
        query = query.eq('account_type', filters.accountType);
      }
    }

    const { data, error } = await query;
    if (error) {
      throw new InternalServerErrorException(`Failed to list accounts: ${error.message}`);
    }

    type Row = {
      login_id: string;
      user_id: string;
      account_type: AccountType;
      organization_id: string | null;
      created_at: string;
      user_profiles:
        | {
            display_name: string;
            preferred_locale: string;
            is_active: boolean;
            must_change_password?: boolean;
          }
        | Array<{
            display_name: string;
            preferred_locale: string;
            is_active: boolean;
            must_change_password?: boolean;
          }>;
      organizations?: { name: string } | Array<{ name: string }> | null;
    };

    const rows = (data ?? []) as unknown as Row[];
    const userIds = rows.map((r) => r.user_id);

    const contactMap = new Map<string, { email: string | null; mobileNumber: string | null }>();
    if (actor.role === 'super_admin' && userIds.length > 0) {
      const { data: vaultRows } = await admin
        .schema('identity_vault')
        .from('staff_identities')
        .select('user_id, email_enc, mobile_enc, dek_wrapped')
        .in('user_id', userIds);

      for (const v of vaultRows ?? []) {
        try {
          contactMap.set(
            v.user_id as string,
            decryptStaffContact({
              email_enc: v.email_enc as string | null,
              mobile_enc: v.mobile_enc as string | null,
              dek_wrapped: v.dek_wrapped as string,
            }),
          );
        } catch {
          contactMap.set(v.user_id as string, { email: null, mobileNumber: null });
        }
      }
    }

    const mapped: ManagedAccountSummary[] = rows.map((row) => {
      const profile = Array.isArray(row.user_profiles)
        ? row.user_profiles[0]
        : row.user_profiles;
      const org = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
      const contact = contactMap.get(row.user_id);

      return {
        userId: row.user_id,
        loginId: row.login_id,
        accountType: row.account_type,
        role: mapAccountTypeToUserRole(row.account_type),
        organizationId: row.organization_id,
        organizationName: org?.name ?? null,
        displayName: profile?.display_name ?? row.login_id,
        email: contact?.email ?? null,
        mobileNumber: contact?.mobileNumber ?? null,
        preferredLocale: profile?.preferred_locale ?? 'en',
        isActive: profile?.is_active ?? true,
        mustChangePassword: Boolean(profile?.must_change_password),
        createdAt: row.created_at,
      };
    });

    return mapped.filter((item) => {
      if (filters?.status === 'active' && !item.isActive) return false;
      if (filters?.status === 'inactive' && item.isActive) return false;
      if (filters?.status === 'pending' && (!item.isActive || !item.mustChangePassword)) {
        return false;
      }
      if (filters?.search?.trim()) {
        const q = filters.search.trim().toLowerCase();
        const matches =
          item.displayName.toLowerCase().includes(q) ||
          item.loginId.toLowerCase().includes(q) ||
          (item.organizationName ?? '').toLowerCase().includes(q);
        if (!matches) return false;
      }
      return true;
    });
  }

  async getAccountDetails(actor: AuthContext, targetUserId: string): Promise<ManagedAccountSummary> {
    const admin = getSupabaseAdminClient();
    await this.loadAndAuthorizeTarget(admin, actor, targetUserId);
    const all = await this.listManagedAccounts(actor);
    const match = all.find((a) => a.userId === targetUserId);
    if (!match) {
      throw new NotFoundException('Account not found.');
    }
    return match;
  }

  async updateAccount(
    actor: AuthContext,
    targetUserId: string,
    input: UpdateAccountInput,
  ): Promise<ManagedAccountSummary> {
    const admin = getSupabaseAdminClient();
    const target = await this.loadAndAuthorizeTarget(admin, actor, targetUserId);

    const profilePatch: Record<string, unknown> = {};
    if (input.displayName !== undefined) {
      const name = input.displayName.trim();
      if (name.length < 2) {
        throw new BadRequestException('displayName must be at least 2 characters.');
      }
      profilePatch.display_name = name;
    }
    if (input.preferredLocale !== undefined) {
      if (!isLocale(input.preferredLocale)) {
        throw new BadRequestException('Invalid preferredLocale.');
      }
      profilePatch.preferred_locale = input.preferredLocale;
    }

    if (Object.keys(profilePatch).length > 0) {
      const { error } = await admin
        .from('user_profiles')
        .update(profilePatch)
        .eq('id', target.user_id);
      if (error) {
        throw new InternalServerErrorException(`Failed to update profile: ${error.message}`);
      }
    }

    let effectiveOrgId = target.organization_id;
    if (
      input.organizationId !== undefined &&
      input.organizationId.trim() &&
      input.organizationId.trim() !== target.organization_id
    ) {
      if (actor.role !== 'super_admin') {
        throw new ForbiddenException('Only Super Admin can reassign organization membership.');
      }
      const nextOrgId = input.organizationId.trim();
      const { data: orgRow } = await admin
        .from('organizations')
        .select('id, status')
        .eq('id', nextOrgId)
        .maybeSingle();
      if (!orgRow) {
        throw new BadRequestException('Target organization does not exist.');
      }

      const { error: memberErr } = await admin
        .from('organization_members')
        .update({ organization_id: nextOrgId })
        .eq('user_id', target.user_id);
      if (memberErr) {
        throw new InternalServerErrorException(`Failed to update organization: ${memberErr.message}`);
      }

      const { error: dirErr } = await admin
        .from('login_id_directory')
        .update({ organization_id: nextOrgId })
        .eq('user_id', target.user_id);
      if (dirErr) {
        throw new InternalServerErrorException(`Failed to update directory org: ${dirErr.message}`);
      }

      effectiveOrgId = nextOrgId;

      await this.writeAuditEvent(admin, {
        eventType: `${target.account_type}.organization_changed`,
        category: 'Administrative Events',
        actor,
        organizationId: nextOrgId,
        resourceId: target.user_id,
        metadata: { previousOrganizationId: target.organization_id ?? 'none', nextOrganizationId: nextOrgId },
      });
    }

    if (input.email !== undefined || input.mobileNumber !== undefined) {
      if (input.email !== undefined && input.email.trim() && !isValidEmail(input.email.trim())) {
        throw new BadRequestException('Invalid email address.');
      }
      if (
        input.mobileNumber !== undefined &&
        input.mobileNumber.trim() &&
        !isValidMobile(input.mobileNumber.trim())
      ) {
        throw new BadRequestException('Invalid mobile number.');
      }

      const currentDetails = await this.getAccountDetails(actor, target.user_id);
      const nextEmail = input.email !== undefined ? input.email.trim() : currentDetails.email;
      const nextMobile =
        input.mobileNumber !== undefined ? input.mobileNumber.trim() : currentDetails.mobileNumber;

      const encrypted = encryptStaffContact({ email: nextEmail, mobileNumber: nextMobile });
      const { error: vaultErr } = await admin
        .schema('identity_vault')
        .from('staff_identities')
        .upsert(
          {
            user_id: target.user_id,
            organization_id: effectiveOrgId,
            email_enc: encrypted.emailEncHex,
            mobile_enc: encrypted.mobileEncHex,
            dek_wrapped: encrypted.dekWrappedHex,
            encryption_key_id: encrypted.encryptionKeyId,
            encryption_key_version: encrypted.encryptionKeyVersion,
            encryption_alg: encrypted.encryptionAlg,
          },
          { onConflict: 'user_id' },
        );

      if (vaultErr) {
        throw new InternalServerErrorException(`Failed to update Identity Vault: ${vaultErr.message}`);
      }
    }

    await this.writeAuditEvent(admin, {
      eventType: `${target.account_type}.profile_updated`,
      category: 'Administrative Events',
      actor,
      organizationId: effectiveOrgId,
      resourceId: target.user_id,
    });

    return this.getAccountDetails(actor, target.user_id);
  }

  async setAccountStatus(
    actor: AuthContext,
    targetUserId: string,
    isActive: boolean,
  ): Promise<{ userId: string; isActive: boolean }> {
    if (actor.userId === targetUserId && !isActive) {
      throw new ForbiddenException('You cannot deactivate your own account.');
    }

    const admin = getSupabaseAdminClient();
    const target = await this.loadAndAuthorizeTarget(admin, actor, targetUserId);

    const { error: profileError } = await admin
      .from('user_profiles')
      .update({ is_active: isActive })
      .eq('id', target.user_id);

    if (profileError) {
      throw new InternalServerErrorException(`Failed to update profile: ${profileError.message}`);
    }

    if (target.organization_id) {
      await admin
        .from('organization_members')
        .update({ status: isActive ? 'active' : 'inactive' })
        .eq('user_id', target.user_id)
        .eq('organization_id', target.organization_id);
    }

    await this.writeAuditEvent(admin, {
      eventType: isActive ? `${target.account_type}.activated` : `${target.account_type}.deactivated`,
      category: 'Administrative Events',
      actor,
      organizationId: target.organization_id,
      resourceId: target.user_id,
    });

    return { userId: target.user_id, isActive };
  }

  async resetAccountPassword(
    actor: AuthContext,
    targetUserId: string,
    requestedPassword?: string,
  ): Promise<{ userId: string; updated: true; temporaryPassword: string }> {
    const admin = getSupabaseAdminClient();
    const target = await this.loadAndAuthorizeTarget(admin, actor, targetUserId);

    const tempPassword =
      target.account_type === 'org_admin' || !requestedPassword
        ? generateTemporaryPassword(14)
        : requestedPassword;

    if (tempPassword.length < 8) {
      throw new BadRequestException('New password must be at least 8 characters.');
    }

    const { error } = await admin.auth.admin.updateUserById(target.user_id, {
      password: tempPassword,
    });

    if (error) {
      throw new InternalServerErrorException(`Failed to reset password: ${error.message}`);
    }

    await admin
      .from('user_profiles')
      .update({ must_change_password: true })
      .eq('id', target.user_id);

    await this.writeAuditEvent(admin, {
      eventType: `${target.account_type}.password_reset_initiated`,
      category: 'Security Events',
      actor,
      organizationId: target.organization_id,
      resourceId: target.user_id,
    });

    return { userId: target.user_id, updated: true, temporaryPassword: tempPassword };
  }

  private async loadAndAuthorizeTarget(
    admin: ReturnType<typeof getSupabaseAdminClient>,
    actor: AuthContext,
    targetUserId: string,
  ): Promise<{ user_id: string; account_type: AccountType; organization_id: string | null }> {
    const { data, error } = await admin
      .from('login_id_directory')
      .select('user_id, account_type, organization_id')
      .eq('user_id', targetUserId)
      .maybeSingle();

    if (error) {
      throw new InternalServerErrorException(`Failed to load target account: ${error.message}`);
    }
    if (!data) {
      throw new NotFoundException('Account not found.');
    }

    const targetType = data.account_type as AccountType;
    const targetOrgId = (data.organization_id as string | null) ?? null;

    if (!canManageTargetAccount(actor.role, actor.organizationId, targetType, targetOrgId)) {
      throw new ForbiddenException(
        'You do not have permission to manage this account or organization.',
      );
    }

    return {
      user_id: data.user_id as string,
      account_type: targetType,
      organization_id: targetOrgId,
    };
  }

  private async allocateUniqueLoginId(
    admin: ReturnType<typeof getSupabaseAdminClient>,
    accountType: AccountType,
  ): Promise<string> {
    for (let attempt = 0; attempt < 5; attempt += 1) {
      const candidate = generateLoginId(accountType);
      const { data } = await admin
        .from('login_id_directory')
        .select('login_id')
        .eq('login_id', candidate)
        .maybeSingle();
      if (!data) {
        return candidate;
      }
    }
    throw new ConflictException('Unable to allocate a unique Login ID. Please retry.');
  }

  private async writeAuditEvent(
    admin: ReturnType<typeof getSupabaseAdminClient>,
    params: {
      eventType: string;
      category: 'Administrative Events' | 'Security Events' | 'Authentication Events';
      actor: AuthContext;
      organizationId: string | null;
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
        organization_id:
          params.organizationId && params.organizationId !== 'platform'
            ? params.organizationId
            : null,
        resource_type: 'UserAccount',
        resource_id: params.resourceId,
        outcome: 'Success',
        metadata: params.metadata ?? {},
      })
      .then(() => undefined, () => undefined);
  }
}
