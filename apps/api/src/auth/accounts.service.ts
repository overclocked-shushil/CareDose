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
import { generateInternalEmail, generateLoginId } from './login-id.service';
import { getSupabaseAdminClient } from './supabase-admin';

export interface CreateAccountInput {
  accountType: AccountType;
  displayName: string;
  password: string;
  organizationId?: string;
  preferredLocale?: Locale;
  assignedUnit?: string;
}

export interface ManagedAccountSummary {
  userId: string;
  loginId: string;
  accountType: AccountType;
  role: UserRole;
  organizationId: string | null;
  displayName: string;
  preferredLocale: string;
  isActive: boolean;
  createdAt: string;
}

function isAccountType(value: unknown): value is AccountType {
  return typeof value === 'string' && (ACCOUNT_TYPES as readonly string[]).includes(value);
}

function isLocale(value: unknown): value is Locale {
  return typeof value === 'string' && (SUPPORTED_LOCALES as readonly string[]).includes(value);
}

@Injectable()
export class AccountsService {
  async createAccount(
    actor: AuthContext,
    input: CreateAccountInput,
  ): Promise<ManagedAccountSummary> {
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

    if (!input.password || input.password.length < 8) {
      throw new BadRequestException('Password must be at least 8 characters.');
    }

    const preferredLocale: Locale = isLocale(input.preferredLocale) ? input.preferredLocale : 'en';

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
    const loginId = await this.allocateUniqueLoginId(admin, input.accountType);
    const internalEmail = generateInternalEmail();
    const mappedRole = mapAccountTypeToUserRole(input.accountType);

    const { data: created, error: createUserError } = await admin.auth.admin.createUser({
      email: internalEmail,
      password: input.password,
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

    try {
      const { error: profileError } = await admin.from('user_profiles').insert({
        id: userId,
        display_name: displayName,
        preferred_locale: preferredLocale,
        login_id: loginId,
        account_type: input.accountType,
        is_active: true,
      });

      if (profileError) {
        throw new Error(`user_profiles insert failed: ${profileError.message}`);
      }

      const { error: memberError } = await admin.from('organization_members').insert({
        organization_id: targetOrganizationId,
        user_id: userId,
        role: mappedRole,
        assigned_unit: input.assignedUnit?.trim() || null,
        status: 'active',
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

      return {
        userId,
        loginId,
        accountType: input.accountType,
        role: mappedRole,
        organizationId: targetOrganizationId,
        displayName,
        preferredLocale,
        isActive: true,
        createdAt: created.user.created_at,
      };
    } catch (err) {
      await admin.auth.admin.deleteUser(userId).catch(() => undefined);
      throw new InternalServerErrorException(
        err instanceof Error ? err.message : 'Failed to provision account records.',
      );
    }
  }

  async listManagedAccounts(
    actor: AuthContext,
    organizationIdFilter?: string,
  ): Promise<ManagedAccountSummary[]> {
    if (actor.role !== 'super_admin' && actor.role !== 'org_admin') {
      throw new ForbiddenException('Insufficient permissions to list accounts.');
    }

    const admin = getSupabaseAdminClient();
    let query = admin
      .from('login_id_directory')
      .select(
        'login_id, user_id, account_type, organization_id, created_at, user_profiles!inner(display_name, preferred_locale, is_active)',
      )
      .neq('account_type', 'super_admin')
      .order('created_at', { ascending: false });

    if (actor.role === 'org_admin') {
      query = query
        .eq('organization_id', actor.organizationId)
        .in('account_type', ['nurse_caregiver', 'patient', 'family']);
    } else if (organizationIdFilter?.trim()) {
      query = query.eq('organization_id', organizationIdFilter.trim());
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
        | { display_name: string; preferred_locale: string; is_active: boolean }
        | Array<{ display_name: string; preferred_locale: string; is_active: boolean }>;
    };

    return ((data ?? []) as unknown as Row[]).map((row) => {
      const profile = Array.isArray(row.user_profiles)
        ? row.user_profiles[0]
        : row.user_profiles;
      return {
        userId: row.user_id,
        loginId: row.login_id,
        accountType: row.account_type,
        role: mapAccountTypeToUserRole(row.account_type),
        organizationId: row.organization_id,
        displayName: profile?.display_name ?? row.login_id,
        preferredLocale: profile?.preferred_locale ?? 'en',
        isActive: profile?.is_active ?? true,
        createdAt: row.created_at,
      };
    });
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

    return { userId: target.user_id, isActive };
  }

  async resetAccountPassword(
    actor: AuthContext,
    targetUserId: string,
    newPassword: string,
  ): Promise<{ userId: string; updated: true }> {
    if (!newPassword || newPassword.length < 8) {
      throw new BadRequestException('New password must be at least 8 characters.');
    }

    const admin = getSupabaseAdminClient();
    const target = await this.loadAndAuthorizeTarget(admin, actor, targetUserId);

    const { error } = await admin.auth.admin.updateUserById(target.user_id, {
      password: newPassword,
    });

    if (error) {
      throw new InternalServerErrorException(`Failed to reset password: ${error.message}`);
    }

    return { userId: target.user_id, updated: true };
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
}
