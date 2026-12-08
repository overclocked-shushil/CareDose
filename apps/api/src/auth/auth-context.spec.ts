import { ForbiddenException, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { createClient } from '@supabase/supabase-js';
import { RolesGuard, SupabaseAuthGuard } from './auth-context';

jest.mock('@supabase/supabase-js', () => ({
  createClient: jest.fn(),
}));

function makeHttpContext(headers: Record<string, string | undefined>, auth?: unknown): ExecutionContext {
  const req = { headers, auth };
  return {
    switchToHttp: () => ({
      getRequest: () => req,
    }),
    getHandler: () => ({}),
    getClass: () => ({}),
  } as unknown as ExecutionContext;
}

describe('SupabaseAuthGuard & RolesGuard', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetAllMocks();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('rejects unconfigured Supabase in production without falling back to dev headers', async () => {
    process.env.NODE_ENV = 'production';
    process.env.ALLOW_DEV_HEADER_AUTH = '1';
    delete process.env.SUPABASE_URL;
    delete process.env.SUPABASE_ANON_KEY;

    const guard = new SupabaseAuthGuard();
    const ctx = makeHttpContext({
      'x-dev-user-id': 'spoof',
      'x-dev-role': 'super_admin',
      'x-dev-org-id': 'org-1',
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('rejects missing Bearer token when Supabase is configured', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon-key-123';

    const guard = new SupabaseAuthGuard();
    const ctx = makeHttpContext({
      'x-dev-role': 'super_admin',
      'x-dev-org-id': 'org-spoof',
    });

    await expect(guard.canActivate(ctx)).rejects.toThrow(UnauthorizedException);
  });

  it('resolves trusted org_admin role from DB and ignores client-supplied x-dev headers', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon-key-123';

    const mockSupabase = {
      auth: {
        getUser: jest.fn().mockResolvedValue({
          data: { user: { id: 'user-123' } },
          error: null,
        }),
      },
      from: jest.fn((table: string) => {
        if (table === 'user_profiles') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'user-123', is_active: true },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'platform_admins') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: jest.fn().mockResolvedValue({
                    data: null,
                    error: null,
                  }),
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: jest.fn().mockResolvedValue({
                  data: [
                    {
                      organization_id: 'org-real-1',
                      role: 'org_admin',
                      status: 'active',
                      organizations: { status: 'active' },
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }),
        };
      }),
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabase);

    const guard = new SupabaseAuthGuard();
    const ctx = makeHttpContext({
      authorization: 'Bearer valid-jwt',
      'x-dev-role': 'super_admin',
      'x-dev-org-id': 'org-spoofed',
    });

    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    const req = ctx.switchToHttp().getRequest<{ auth: unknown }>();
    expect(req.auth).toEqual({
      userId: 'user-123',
      role: 'org_admin',
      organizationId: 'org-real-1',
      mustChangePassword: false,
    });
  });

  it('blocks normal API routes when must_change_password is true, but allows AllowPendingPasswordChange routes', async () => {
    process.env.SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_ANON_KEY = 'anon-key-123';

    const mockSupabase = {
      auth: {
        getUser: jest.fn().mockResolvedValue({
          data: { user: { id: 'user-pending-pw' } },
          error: null,
        }),
      },
      from: jest.fn((table: string) => {
        if (table === 'user_profiles') {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: jest.fn().mockResolvedValue({
                  data: { id: 'user-pending-pw', is_active: true, must_change_password: true },
                  error: null,
                }),
              }),
            }),
          };
        }
        if (table === 'platform_admins') {
          return {
            select: () => ({
              eq: () => ({
                eq: () => ({
                  maybeSingle: jest.fn().mockResolvedValue({ data: null, error: null }),
                }),
              }),
            }),
          };
        }
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: jest.fn().mockResolvedValue({
                  data: [
                    {
                      organization_id: 'org-real-1',
                      role: 'org_admin',
                      status: 'active',
                      organizations: { status: 'active' },
                    },
                  ],
                  error: null,
                }),
              }),
            }),
          }),
        };
      }),
    };

    (createClient as jest.Mock).mockReturnValue(mockSupabase);

    const blockedGuard = new SupabaseAuthGuard({
      getAllAndOverride: jest.fn().mockReturnValue(false),
    } as unknown as Reflector);
    await expect(
      blockedGuard.canActivate(makeHttpContext({ authorization: 'Bearer valid-jwt' })),
    ).rejects.toThrow(ForbiddenException);

    const allowedGuard = new SupabaseAuthGuard({
      getAllAndOverride: jest.fn().mockReturnValue(true),
    } as unknown as Reflector);
    await expect(
      allowedGuard.canActivate(makeHttpContext({ authorization: 'Bearer valid-jwt' })),
    ).resolves.toBe(true);
  });

  it('rejects roles not permitted by RolesGuard', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['org_admin']),
    } as unknown as Reflector;
    const rolesGuard = new RolesGuard(reflector);
    const ctx = makeHttpContext({}, { userId: 'u1', role: 'patient_family', organizationId: 'o1' });

    expect(() => rolesGuard.canActivate(ctx)).toThrow(ForbiddenException);
  });
});
