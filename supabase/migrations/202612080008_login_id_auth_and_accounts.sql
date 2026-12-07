-- =============================================================================
-- CareDose Migration 0008: Login ID Authentication & Account Hierarchy
-- =============================================================================

-- 1. Extend user_profiles with non-PII Login ID and account_type metadata
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS login_id text UNIQUE,
  ADD COLUMN IF NOT EXISTS account_type text;

ALTER TABLE public.user_profiles
  DROP CONSTRAINT IF EXISTS chk_user_profile_login_id_format;

ALTER TABLE public.user_profiles
  ADD CONSTRAINT chk_user_profile_login_id_format
  CHECK (login_id IS NULL OR login_id ~ '^(PAT|FAM|NUR|ADM|SAD)-[A-Z0-9]{8}$');

ALTER TABLE public.user_profiles
  DROP CONSTRAINT IF EXISTS chk_user_profile_account_type;

ALTER TABLE public.user_profiles
  ADD CONSTRAINT chk_user_profile_account_type
  CHECK (
    account_type IS NULL
    OR account_type IN ('patient', 'family', 'nurse_caregiver', 'org_admin', 'super_admin')
  );

CREATE INDEX IF NOT EXISTS idx_user_profiles_login_id
  ON public.user_profiles(login_id)
  WHERE login_id IS NOT NULL;

-- 2. Server-only Login ID -> internal Supabase Auth email directory
--    Never readable by anon or authenticated clients; accessed only via service_role.
CREATE TABLE IF NOT EXISTS public.login_id_directory (
  login_id text PRIMARY KEY
    CONSTRAINT chk_login_id_dir_format CHECK (login_id ~ '^(PAT|FAM|NUR|ADM|SAD)-[A-Z0-9]{8}$'),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  internal_email text NOT NULL UNIQUE,
  account_type text NOT NULL
    CONSTRAINT chk_login_id_dir_account_type CHECK (
      account_type IN ('patient', 'family', 'nurse_caregiver', 'org_admin', 'super_admin')
    ),
  organization_id uuid REFERENCES public.organizations(id) ON DELETE CASCADE,
  created_by uuid REFERENCES auth.users(id),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL PRIVILEGES ON TABLE public.login_id_directory FROM PUBLIC, anon, authenticated;
ALTER TABLE public.login_id_directory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.login_id_directory FORCE ROW LEVEL SECURITY;
