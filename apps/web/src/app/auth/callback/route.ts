import { NextResponse } from 'next/server';
import { DEFAULT_LOCALE } from '@caredose/shared';
import { createServerSupabaseClient } from '@/lib/supabase/server';
import { isSafeRedirectPath } from '@/lib/supabase/auth-context';
import { isSupabaseConfigured } from '@/lib/supabase/config';

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = isSafeRedirectPath(searchParams.get('next')) ?? `/${DEFAULT_LOCALE}/shells/auth`;

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${origin}/${DEFAULT_LOCALE}/shells/auth?error=not_configured`);
  }

  if (code) {
    const supabase = await createServerSupabaseClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
  }

  return NextResponse.redirect(
    `${origin}/${DEFAULT_LOCALE}/shells/auth?error=auth_callback_failed`,
  );
}
