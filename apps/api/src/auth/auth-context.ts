import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  createParamDecorator,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { USER_ROLES, type UserRole } from '@caredose/shared';

export interface AuthContext {
  userId: string;
  role: UserRole;
  organizationId: string;
  consentedResidentIds?: string[];
}

export const ROLES_KEY = 'caredose_roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export const CurrentAuth = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthContext => {
    const req = ctx.switchToHttp().getRequest<{ auth?: AuthContext }>();
    if (!req.auth) {
      throw new UnauthorizedException('Missing authentication context');
    }
    return req.auth;
  },
);

function isUserRole(value: string): value is UserRole {
  return (USER_ROLES as readonly string[]).includes(value);
}

/**
 * Phase 1 dev-only AuthContext provider reading headers.
 * Phase 2 replaces this guard with Supabase Auth JWT verification.
 */
@Injectable()
export class DevHeaderAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<{
      headers: Record<string, string | string[] | undefined>;
      auth?: AuthContext;
    }>();

    const rawUserId = req.headers['x-dev-user-id'];
    const rawRole = req.headers['x-dev-role'];
    const rawOrgId = req.headers['x-dev-org-id'];
    const rawConsented = req.headers['x-dev-consented-residents'];

    const userId = Array.isArray(rawUserId) ? rawUserId[0] : rawUserId;
    const role = Array.isArray(rawRole) ? rawRole[0] : rawRole;
    const organizationId = Array.isArray(rawOrgId) ? rawOrgId[0] : rawOrgId;
    const consentedStr = Array.isArray(rawConsented) ? rawConsented[0] : rawConsented;

    if (process.env.REQUIRE_AUTH_HEADERS === '1' && (!userId || !role || !organizationId)) {
      throw new UnauthorizedException('Authentication headers required');
    }

    const resolvedRole = role ?? 'nurse_caregiver';
    if (!isUserRole(resolvedRole)) {
      throw new UnauthorizedException('Invalid role in auth context');
    }

    req.auth = {
      userId: userId ?? 'dev-nurse-1',
      role: resolvedRole,
      organizationId: organizationId ?? 'org-ananda-blr',
      consentedResidentIds: consentedStr
        ? consentedStr
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined,
    };
    return true;
  }
}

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
      throw new ForbiddenException(`Role ${req.auth.role} is not permitted for this resource`);
    }
    return true;
  }
}
