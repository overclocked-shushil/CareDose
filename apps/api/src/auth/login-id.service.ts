import { Injectable, UnauthorizedException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import {
  isValidLoginId,
  LOGIN_ID_PREFIXES,
  normalizeLoginId,
  type AccountType,
} from '@caredose/shared';
import { getSupabaseAdminClient, getSupabaseAnonClient } from './supabase-admin';

const LOGIN_ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // 32 unambiguous chars
const INVALID_CREDENTIALS_MESSAGE = 'Invalid Login ID or password.';

export interface LoginWithIdResult {
  loginId: string;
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

    return {
      loginId: entry.login_id as string,
      session: {
        accessToken: authData.session.access_token,
        refreshToken: authData.session.refresh_token,
        expiresIn: authData.session.expires_in,
        expiresAt: authData.session.expires_at ?? null,
      },
    };
  }
}
