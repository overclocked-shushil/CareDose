import { createServerClient } from '@supabase/ssr';
import createIntlMiddleware from 'next-intl/middleware';
import { NextResponse, type NextRequest } from 'next/server';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES } from '@caredose/shared';
import { routing } from './i18n/routing';
import {
  getDashboardPathForRole,
  isProtectedShellPath,
  isRoleAllowedOnPath,
  resolveAuthenticatedUserContext,
} from './lib/supabase/auth-context';
import { getSupabasePublicConfig, isSupabaseConfigured } from './lib/supabase/config';

const handleI18nRouting = createIntlMiddleware(routing);

function extractLocaleAndPath(pathname: string): {
  locale: string;
  pathnameWithoutLocale: string;
} {
  const segments = pathname.split('/').filter(Boolean);
  const first = segments[0];
  if (first && (SUPPORTED_LOCALES as readonly string[]).includes(first)) {
    const rest = `/${segments.slice(1).join('/')}`;
    return { locale: first, pathnameWithoutLocale: rest === '/' ? '/' : rest };
  }
  return { locale: DEFAULT_LOCALE, pathnameWithoutLocale: pathname || '/' };
}

function redirectWithCookies(url: URL, sourceResponse: NextResponse): NextResponse {
  const redirectResponse = NextResponse.redirect(url);
  for (const cookie of sourceResponse.cookies.getAll()) {
    redirectResponse.cookies.set(cookie);
  }
  return redirectResponse;
}

export async function middleware(request: NextRequest) {
  // Skip i18n/session wrapping for Next internals and API/auth callback route handlers
  if (request.nextUrl.pathname.startsWith('/auth/callback')) {
    return NextResponse.next();
  }

  let response = handleI18nRouting(request);
  const { locale, pathnameWithoutLocale } = extractLocaleAndPath(request.nextUrl.pathname);
  const isProtected = isProtectedShellPath(pathnameWithoutLocale);

  if (!isSupabaseConfigured()) {
    if (isProtected) {
      const loginUrl = new URL(`/${locale}/shells/auth`, request.url);
      loginUrl.searchParams.set('next', pathnameWithoutLocale);
      return redirectWithCookies(loginUrl, response);
    }
    return response;
  }

  const { url, anonKey } = getSupabasePublicConfig();

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        const nextResponse = handleI18nRouting(request);
        for (const { name, value, options } of cookiesToSet) {
          nextResponse.cookies.set(name, value, options);
        }
        response = nextResponse;
      },
    },
  });

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  const hasAuthCookie = request.cookies
    .getAll()
    .some((cookie) => cookie.name.startsWith('sb-') && cookie.name.includes('auth-token'));

  if (isProtected && (userError || !user)) {
    const loginUrl = new URL(`/${locale}/shells/auth`, request.url);
    loginUrl.searchParams.set('next', pathnameWithoutLocale);
    if (hasAuthCookie) {
      loginUrl.searchParams.set('error', 'session_expired');
    }
    return redirectWithCookies(loginUrl, response);
  }

  if (user && !userError) {
    if (isProtected) {
      try {
        const authContext = await resolveAuthenticatedUserContext(supabase);
        if (authContext?.authorized && authContext.mustChangePassword) {
          const authUrl = new URL(`/${locale}/shells/auth`, request.url);
          return redirectWithCookies(authUrl, response);
        }
        if (
          !authContext?.authorized ||
          !authContext.role ||
          !isRoleAllowedOnPath(authContext.role, pathnameWithoutLocale)
        ) {
          const unauthorizedUrl = new URL(`/${locale}/unauthorized`, request.url);
          return redirectWithCookies(unauthorizedUrl, response);
        }
      } catch {
        const loginUrl = new URL(`/${locale}/shells/auth`, request.url);
        loginUrl.searchParams.set('error', 'session_error');
        return redirectWithCookies(loginUrl, response);
      }
    } else if (pathnameWithoutLocale === '/shells/auth') {
      try {
        const authContext = await resolveAuthenticatedUserContext(supabase);
        if (authContext?.authorized && authContext.role && !authContext.mustChangePassword) {
          const dashboardUrl = new URL(
            `/${locale}${getDashboardPathForRole(authContext.role)}`,
            request.url,
          );
          return redirectWithCookies(dashboardUrl, response);
        }
      } catch {
        // Stay on auth page if profile/role lookup fails
      }
    }
  }

  return response;
}

export const config = {
  matcher: ['/', '/(en|hi|kn)/:path*', '/((?!api|_next|_vercel|.*\\..*).*)'],
};
