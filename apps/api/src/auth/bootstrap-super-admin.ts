import { SUPPORTED_LOCALES, type Locale } from '@caredose/shared';
import { loadApiEnv } from '../env';
import { generateInternalEmail, generateLoginId } from './login-id.service';
import { getSupabaseAdminClient } from './supabase-admin';

function isLocale(value: string | undefined): value is Locale {
  return Boolean(value && (SUPPORTED_LOCALES as readonly string[]).includes(value));
}

async function main(): Promise<void> {
  loadApiEnv();

  const displayName = process.env.BOOTSTRAP_DISPLAY_NAME?.trim();
  const password = process.env.BOOTSTRAP_PASSWORD;
  const preferredLocale: Locale = isLocale(process.env.BOOTSTRAP_LOCALE)
    ? process.env.BOOTSTRAP_LOCALE
    : 'en';

  if (!displayName || displayName.length < 2) {
    throw new Error('BOOTSTRAP_DISPLAY_NAME must be set (at least 2 characters).');
  }
  if (!password || password.length < 12) {
    throw new Error('BOOTSTRAP_PASSWORD must be set (at least 12 characters).');
  }

  const admin = getSupabaseAdminClient();

  const { data: existingAdmins, error: checkError } = await admin
    .from('platform_admins')
    .select('user_id')
    .limit(1);

  if (checkError) {
    throw new Error(`Failed to check existing platform_admins: ${checkError.message}`);
  }
  if (existingAdmins && existingAdmins.length > 0) {
    throw new Error('A Super Admin already exists. Refusing to create a duplicate account.');
  }

  const loginId = generateLoginId('super_admin');
  const internalEmail = generateInternalEmail();

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: internalEmail,
    password,
    email_confirm: true,
    user_metadata: {
      login_id: loginId,
      account_type: 'super_admin',
      display_name: displayName,
    },
  });

  if (createError || !created.user) {
    throw new Error(createError?.message ?? 'Failed to create Super Admin in Supabase Auth.');
  }

  const userId = created.user.id;

  try {
    const { error: profileError } = await admin.from('user_profiles').insert({
      id: userId,
      display_name: displayName,
      preferred_locale: preferredLocale,
      login_id: loginId,
      account_type: 'super_admin',
      is_active: true,
    });
    if (profileError) {
      throw new Error(`user_profiles insert failed: ${profileError.message}`);
    }

    const { error: platformError } = await admin.from('platform_admins').insert({
      user_id: userId,
      is_active: true,
    });
    if (platformError) {
      throw new Error(`platform_admins insert failed: ${platformError.message}`);
    }

    const { error: dirError } = await admin.from('login_id_directory').insert({
      login_id: loginId,
      user_id: userId,
      internal_email: internalEmail,
      account_type: 'super_admin',
      organization_id: null,
      created_by: userId,
    });
    if (dirError) {
      throw new Error(`login_id_directory insert failed: ${dirError.message}`);
    }

    console.log(
      JSON.stringify({
        status: 'created',
        userId,
        loginId,
        accountType: 'super_admin',
        preferredLocale,
      }),
    );
  } catch (err) {
    await admin.auth.admin.deleteUser(userId).catch(() => undefined);
    throw err;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : 'Bootstrap failed.');
  process.exit(1);
});
