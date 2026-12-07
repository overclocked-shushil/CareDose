import { ServiceUnavailableException } from '@nestjs/common';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function isPlaceholder(value: string | undefined): boolean {
  if (!value) return true;
  return (
    value.includes('replace-project-ref') ||
    value.includes('replace-with-') ||
    value.trim().length === 0
  );
}

export function getSupabaseUrl(): string {
  const url = process.env.SUPABASE_URL ?? process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (isPlaceholder(url)) {
    throw new ServiceUnavailableException('Supabase URL is not configured.');
  }
  return url as string;
}

export function getSupabaseAnonClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const anonKey = process.env.SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (isPlaceholder(anonKey)) {
    throw new ServiceUnavailableException('Supabase anon key is not configured.');
  }
  return createClient(url, anonKey as string, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

export function getSupabaseAdminClient(): SupabaseClient {
  const url = getSupabaseUrl();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (isPlaceholder(serviceRoleKey)) {
    throw new ServiceUnavailableException(
      'Supabase service-role key is required for server-side Login ID resolution.',
    );
  }
  return createClient(url, serviceRoleKey as string, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}
