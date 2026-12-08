import type { SupabaseClient } from '@supabase/supabase-js';
import { USER_ROLES, type UserRole } from '@caredose/shared';

export interface ResolvedAuthContext {
  userId: string;
  email: string | null;
  displayName: string;
  preferredLocale: string | null;
  role: UserRole | null;
  organizationId: string | null;
  organizationName: string | null;
  organizationSlug: string | null;
  authorized: boolean;
  mustChangePassword: boolean;
  reason?: 'inactive_profile' | 'no_role_membership' | 'inactive_organization';
}

export const ROLE_DASHBOARD_PATHS: Record<UserRole, string> = {
  super_admin: '/shells/platform',
  org_admin: '/shells/org',
  nurse_caregiver: '/shells/nurse',
  patient_family: '/shells/family',
};

const SHELL_ALLOWED_ROLES: Array<{ prefix: string; roles: readonly UserRole[] }> = [
  { prefix: '/shells/platform', roles: ['super_admin'] },
  { prefix: '/shells/org', roles: ['org_admin'] },
  { prefix: '/shells/nurse', roles: ['nurse_caregiver'] },
  { prefix: '/shells/family', roles: ['patient_family'] },
];

function isValidRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

export function getDashboardPathForRole(role: UserRole): string {
  return ROLE_DASHBOARD_PATHS[role];
}

export function getRequiredRolesForShellPath(
  pathnameWithoutLocale: string,
): readonly UserRole[] | null {
  const match = SHELL_ALLOWED_ROLES.find(
    (entry) =>
      pathnameWithoutLocale === entry.prefix ||
      pathnameWithoutLocale.startsWith(`${entry.prefix}/`),
  );
  return match ? match.roles : null;
}

export function isProtectedShellPath(pathnameWithoutLocale: string): boolean {
  return getRequiredRolesForShellPath(pathnameWithoutLocale) !== null;
}

export function isRoleAllowedOnPath(
  role: UserRole | null,
  pathnameWithoutLocale: string,
): boolean {
  const required = getRequiredRolesForShellPath(pathnameWithoutLocale);
  if (!required) return true;
  if (!role) return false;
  return required.includes(role);
}

export function isSafeRedirectPath(path: string | null | undefined): string | null {
  if (!path) return null;
  if (!path.startsWith('/') || path.startsWith('//')) return null;
  return path;
}

interface OrganizationJoinRow {
  id?: string;
  name?: string;
  slug?: string;
  status?: string;
}

interface MembershipRow {
  organization_id: string;
  role: string;
  status: string;
  organizations: OrganizationJoinRow | OrganizationJoinRow[] | null;
}

/**
 * Resolves the authenticated user's profile, platform admin status, and active organization
 * membership directly from PostgreSQL tables protected by RLS.
 *
 * Never trusts client-supplied roles or organization IDs and never queries Identity Vault
 * or Clinical Zone tables during authentication.
 */
export async function resolveAuthenticatedUserContext(
  supabase: SupabaseClient,
): Promise<ResolvedAuthContext | null> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    return null;
  }

  const { data: profile, error: profileError } = await supabase
    .from('user_profiles')
    .select('id, display_name, preferred_locale, is_active, must_change_password')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    throw new Error(`Failed to load user profile: ${profileError.message}`);
  }

  const displayName =
    profile?.display_name?.trim() || user.email?.split('@')[0] || 'CareDose User';

  const mustChangePassword = Boolean(profile?.must_change_password);

  if (profile && profile.is_active === false) {
    return {
      userId: user.id,
      email: user.email ?? null,
      displayName,
      preferredLocale: profile.preferred_locale ?? null,
      role: null,
      organizationId: null,
      organizationName: null,
      organizationSlug: null,
      authorized: false,
      mustChangePassword,
      reason: 'inactive_profile',
    };
  }

  const { data: platformAdmin, error: platformError } = await supabase
    .from('platform_admins')
    .select('user_id, is_active')
    .eq('user_id', user.id)
    .eq('is_active', true)
    .maybeSingle();

  if (platformError) {
    throw new Error(`Failed to verify platform admin membership: ${platformError.message}`);
  }

  if (platformAdmin?.is_active) {
    return {
      userId: user.id,
      email: user.email ?? null,
      displayName,
      preferredLocale: profile?.preferred_locale ?? null,
      role: 'super_admin',
      organizationId: null,
      organizationName: 'CareDose Platform',
      organizationSlug: 'platform',
      authorized: true,
      mustChangePassword,
    };
  }

  const { data: memberships, error: membershipError } = await supabase
    .from('organization_members')
    .select('organization_id, role, status, organizations(id, name, slug, status)')
    .eq('user_id', user.id)
    .eq('status', 'active')
    .order('created_at', { ascending: true });

  if (membershipError) {
    throw new Error(`Failed to resolve organization membership: ${membershipError.message}`);
  }

  const rows = (memberships ?? []) as unknown as MembershipRow[];
  for (const row of rows) {
    if (!isValidRole(row.role) || row.role === 'super_admin') {
      continue;
    }

    const org = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
    if (org?.status && org.status !== 'active') {
      continue;
    }

    return {
      userId: user.id,
      email: user.email ?? null,
      displayName,
      preferredLocale: profile?.preferred_locale ?? null,
      role: row.role,
      organizationId: row.organization_id,
      organizationName: org?.name ?? 'Organization Workspace',
      organizationSlug: org?.slug ?? null,
      authorized: true,
      mustChangePassword,
    };
  }

  const hasInactiveOrg = rows.some((row) => {
    const org = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
    return org?.status && org.status !== 'active';
  });

  return {
    userId: user.id,
    email: user.email ?? null,
    displayName,
    preferredLocale: profile?.preferred_locale ?? null,
    role: null,
    organizationId: null,
    organizationName: null,
    organizationSlug: null,
    authorized: false,
    mustChangePassword,
    reason: hasInactiveOrg ? 'inactive_organization' : 'no_role_membership',
  };
}
