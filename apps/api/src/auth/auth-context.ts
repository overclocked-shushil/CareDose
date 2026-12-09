import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Optional,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createClient } from '@supabase/supabase-js';
import { USER_ROLES, type UserRole } from '@caredose/shared';

export interface AuthContext {
  userId: string;
  role: UserRole;
  organizationId: string;
  mustChangePassword?: boolean;
  consentedResidentIds?: string[];
}

export const ROLES_KEY = 'caredose_roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const ALLOW_PENDING_PASSWORD_CHANGE_KEY = 'caredose_allow_pending_password_change';
export const AllowPendingPasswordChange = () => SetMetadata(ALLOW_PENDING_PASSWORD_CHANGE_KEY, true);

export const CurrentAuth = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthContext => {
    const req = ctx.switchToHttp().getRequest<{ auth?: AuthContext }>();
    if (!req.auth) {
      throw new UnauthorizedException('Missing authentication context');
    }
    return req.auth;
  },
);

function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  return (
    value.includes('replace-project-ref') ||
    value.includes('replace-with-') ||
    value.trim().length === 0
  );
}

function extractBearerToken(authHeader: string | string[] | undefined): string | null {
  const raw = Array.isArray(authHeader) ? authHeader[0] : authHeader;
  if (!raw) return null;
  const [scheme, token] = raw.split(' ');
  if (scheme?.toLowerCase() !== 'bearer' || !token?.trim()) {
    return null;
  }
  return token.trim();
}

interface OrganizationJoinRow {
  status?: string;
}

interface MembershipRow {
  organization_id: string;
  role: string;
  status: string;
  organizations: OrganizationJoinRow | OrganizationJoinRow[] | null;
}

/**
 * Verifies Supabase Auth JWTs and resolves user profile, platform admin status, and
 * active organization membership from PostgreSQL under RLS (never using service-role bypass
 * or trusting client-supplied role/organization headers).
 */
@Injectable()
export class SupabaseAuthGuard implements CanActivate {
  constructor(@Optional() private readonly reflector?: Reflector) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      auth?: AuthContext;
    }>();

    const supabaseUrl = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey =
      process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (isPlaceholder(supabaseUrl) || isPlaceholder(supabaseAnonKey)) {
      if (process.env.NODE_ENV !== 'production' && process.env.ALLOW_DEV_HEADER_AUTH === '1') {
        req.auth = this.resolveDevHeaderFallback(req.headers);
        return true;
      }
      throw new UnauthorizedException('Supabase authentication is not configured');
    }

    const token = extractBearerToken(req.headers['authorization']);
    if (!token) {
      throw new UnauthorizedException('Missing Bearer authorization token');
    }

    const supabase = createClient(supabaseUrl as string, supabaseAnonKey as string, {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser(token);

    if (userError || !user) {
      throw new UnauthorizedException('Invalid or expired authentication token');
    }

    const { data: profile, error: profileError } = await supabase
      .from('user_profiles')
      .select('id, is_active, must_change_password')
      .eq('id', user.id)
      .maybeSingle();

    if (profileError) {
      throw new UnauthorizedException('Unable to verify user profile');
    }
    if (profile && profile.is_active === false) {
      throw new ForbiddenException('User profile is inactive');
    }

    const mustChangePassword = Boolean(profile?.must_change_password);
    const allowPendingPasswordChange = Boolean(
      this.reflector?.getAllAndOverride<boolean>(ALLOW_PENDING_PASSWORD_CHANGE_KEY, [
        context.getHandler(),
        context.getClass(),
      ]),
    );
    if (mustChangePassword && !allowPendingPasswordChange) {
      throw new ForbiddenException(
        'Password change is required before accessing CareDose resources.',
      );
    }

    const { data: platformAdmin, error: platformError } = await supabase
      .from('platform_admins')
      .select('user_id, is_active')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .maybeSingle();

    if (platformError) {
      throw new UnauthorizedException('Unable to verify platform administrator status');
    }

    if (platformAdmin?.is_active) {
      req.auth = {
        userId: user.id,
        role: 'super_admin',
        organizationId: 'platform',
        mustChangePassword,
      };
      return true;
    }

    const { data: memberships, error: membershipError } = await supabase
      .from('organization_members')
      .select('organization_id, role, status, organizations(status)')
      .eq('user_id', user.id)
      .eq('status', 'active')
      .order('created_at', { ascending: true });

    if (membershipError) {
      throw new UnauthorizedException('Unable to resolve organization membership');
    }

    const rows = (memberships ?? []) as unknown as MembershipRow[];
    for (const row of rows) {
      if (!isUserRole(row.role) || row.role === 'super_admin') {
        continue;
      }
      const org = Array.isArray(row.organizations) ? row.organizations[0] : row.organizations;
      if (org?.status && org.status !== 'active') {
        continue;
      }

      let consentedResidentIds: string[] | undefined;
      if (row.role === 'patient_family') {
        const [{ data: selfPatients }, { data: familyConsents }] = await Promise.all([
          supabase
            .schema('clinical')
            .from('patient_records')
            .select('health_id')
            .eq('org_id', row.organization_id)
            .eq('patient_user_id', user.id),
          supabase
            .schema('identity_vault')
            .from('family_consents')
            .select('health_id')
            .eq('organization_id', row.organization_id)
            .eq('family_user_id', user.id)
            .eq('consent_status', 'active'),
        ]);
        const ids = new Set<string>();
        for (const p of (selfPatients ?? []) as Array<{ health_id: string }>) {
          ids.add(p.health_id);
        }
        for (const c of (familyConsents ?? []) as Array<{ health_id: string }>) {
          ids.add(c.health_id);
        }
        consentedResidentIds = Array.from(ids);
      }

      req.auth = {
        userId: user.id,
        role: row.role,
        organizationId: row.organization_id,
        mustChangePassword,
        ...(consentedResidentIds ? { consentedResidentIds } : {}),
      };
      return true;
    }

    throw new ForbiddenException('No active CareDose role or organization membership found');
  }

  private resolveDevHeaderFallback(
    headers: Record<string, string | string[] | undefined>,
  ): AuthContext {
    const rawUserId = headers['x-dev-user-id'];
    const rawRole = headers['x-dev-role'];
    const rawOrgId = headers['x-dev-org-id'];
    const rawConsented = headers['x-dev-consented-residents'];

    const userId = Array.isArray(rawUserId) ? rawUserId[0] : rawUserId;
    const role = Array.isArray(rawRole) ? rawRole[0] : rawRole;
    const organizationId = Array.isArray(rawOrgId) ? rawOrgId[0] : rawOrgId;
    const consentedStr = Array.isArray(rawConsented) ? rawConsented[0] : rawConsented;

    if (!userId || !role || !organizationId) {
      throw new UnauthorizedException('Authentication headers required in dev header mode');
    }
    if (!isUserRole(role)) {
      throw new UnauthorizedException('Invalid role in auth context');
    }

    return {
      userId,
      role,
      organizationId,
      consentedResidentIds: consentedStr
        ? consentedStr
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined,
    };
  }
}

/**
 * @deprecated Use SupabaseAuthGuard. Preserved only as a named export for compatibility.
 */
export const DevHeaderAuthGuard = SupabaseAuthGuard;

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredRoles = this.reflector.getAllAndOverride<UserRole[] | undefined>(ROLES_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredRoles || requiredRoles.length === 0) {
      return true;
    }

    const req = context.switchToHttp().getRequest<{ auth?: AuthContext }>();
    if (!req.auth) {
      throw new UnauthorizedException('Missing authentication context');
    }
    if (!requiredRoles.includes(req.auth.role)) {
      throw new ForbiddenException(`Role ${req.auth.role} is not permitted for this operation`);
    }
    return true;
  }
}
