import { BadRequestException, Injectable, InternalServerErrorException, UnauthorizedException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {
  isValidLoginId,
  LOGIN_ID_PREFIXES,
  normalizeLoginId,
  type AccountType,
} from '@caredose/shared';
import type { AuthContext } from './auth-context';
import { getSupabaseAdminClient, getSupabaseAnonClient } from './supabase-admin';

const LOGIN_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 unambiguous chars
const TEMP_PASSWORD_CHARSETS = [
  'ABCDEFGHJKLMNPQRSTUVWXYZ',
  'abcdefghijkmnopqrstuvwxyz',
  '23456789',
  '!@#$%^&*',
] as const;
const TEMP_PASSWORD_ALL = TEMP_PASSWORD_CHARSETS.join('');
const INVALID_CREDENTIALS_MESSAGE = 'Invalid Login ID or password.';

export interface LoginWithIdResult {
  loginId: string;
  mustChangePassword: boolean;
  session: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    expiresAt: number | null;
  };
}

export function generateLoginId(accountType: AccountType): string {
  const bytes = randomBytes(8);
  let suffix = '';
  for (let i = 0; i < 8; i += 1) {
    suffix += LOGIN_ID_ALPHABET[bytes[i] & 31];
  }
  return `${LOGIN_ID_PREFIXES[accountType]}-${suffix}`;
}

export function generateInternalEmail(): string {
  return `u.${randomBytes(12).toString('hex')}@auth.caredose.internal`;
}

/**
 * Generates a cryptographically random 14-character temporary password
 * containing uppercase, lowercase, numeric, and symbol characters.
 */
export function generateTemporaryPassword(length = 14): string {
  const safeLength = Math.max(12, length);
  const chars: string[] = [];

  for (const set of TEMP_PASSWORD_CHARSETS) {
    const idx = randomBytes(1)[0] % set.length;
    chars.push(set[idx]);
  }

  const remaining = safeLength - chars.length;
  const rand = randomBytes(remaining);
  for (let i = 0; i < remaining; i += 1) {
    chars.push(TEMP_PASSWORD_ALL[rand[i] % TEMP_PASSWORD_ALL.length]);
  }

  // Fisher-Yates shuffle with cryptographic randomness
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomBytes(1)[0] % (i + 1);
    const tmp = chars[i];
    chars[i] = chars[j];
    chars[j] = tmp;
  }

  return chars.join('');
}

@Injectable()
export class LoginIdService {
  async authenticateWithLoginId(
    rawLoginId: string | undefined,
    password: string | undefined,
  ): Promise<LoginWithIdResult> {
    if (!rawLoginId || !password || password.length === 0) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const loginId = normalizeLoginId(rawLoginId);
    if (!isValidLoginId(loginId)) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const admin = getSupabaseAdminClient();
    const { data: entry, error: lookupError } = await admin
      .from('login_id_directory')
      .select('login_id, user_id, internal_email')
      .eq('login_id', loginId)
      .maybeSingle();

    if (lookupError || !entry?.internal_email) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const anon = getSupabaseAnonClient();
    const { data: authData, error: authError } = await anon.auth.signInWithPassword({
      email: entry.internal_email as string,
      password,
    });

    if (authError || !authData.session) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const { data: profile } = await admin
      .from('user_profiles')
      .select('must_change_password')
      .eq('id', entry.user_id as string)
      .maybeSingle();

    return {
      loginId: entry.login_id as string,
      mustChangePassword: Boolean(profile?.must_change_password),
      session: {
        accessToken: authData.session.access_token,
        refreshToken: authData.session.refresh_token,
        expiresIn: authData.session.expires_in,
        expiresAt: authData.session.expires_at ?? null,
      },
    };
  }

  async changeFirstLoginPassword(
    actor: AuthContext,
    newPassword: string | undefined,
  ): Promise<{ userId: string; mustChangePassword: false }> {
    if (!newPassword || newPassword.trim().length < 10) {
      throw new BadRequestException('New password must be at least 10 non-whitespace characters.');
    }

    const admin = getSupabaseAdminClient();
    const { error: authErr } = await admin.auth.admin.updateUserById(actor.userId, {
      password: newPassword,
    });
    if (authErr) {
      throw new InternalServerErrorException(`Failed to update password: ${authErr.message}`);
    }

    const { error: profileErr } = await admin
      .from('user_profiles')
      .update({ must_change_password: false })
      .eq('id', actor.userId);
    if (profileErr) {
      throw new InternalServerErrorException(`Failed to update profile: ${profileErr.message}`);
    }

    await admin
      .schema('audit')
      .from('audit_events')
      .insert({
        event_type: 'auth.first_login_password_changed',
        category: 'Authentication Events',
        actor_id: actor.userId,
        actor_role: actor.role,
        organization_id: actor.organizationId === 'platform' ? null : actor.organizationId,
        resource_type: 'UserAccount',
        resource_id: actor.userId,
        outcome: 'Success',
      })
      .then(() => undefined, () => undefined);

    return { userId: actor.userId, mustChangePassword: false };
  }
}
