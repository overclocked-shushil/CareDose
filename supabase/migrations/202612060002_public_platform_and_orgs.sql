-- =============================================================================
-- CareDose Migration 0002: Public Schema (Platform & Organization Management)
-- =============================================================================

-- 1. Organizations (Tenants)
CREATE TABLE IF NOT EXISTS public.organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  region text NOT NULL DEFAULT 'India',
  plan text NOT NULL DEFAULT 'Standard',
  status public.org_status NOT NULL DEFAULT 'pending',
  timezone text NOT NULL DEFAULT 'Asia/Kolkata',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 2. Organization Settings (1:1 per tenant)
CREATE TABLE IF NOT EXISTS public.organization_settings (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  slm_enabled boolean NOT NULL DEFAULT true,
  family_visible_updates boolean NOT NULL DEFAULT false,
  shift_start_hours_ist integer[] NOT NULL DEFAULT ARRAY[7, 14, 21]
    CONSTRAINT chk_shift_hours_len CHECK (cardinality(shift_start_hours_ist) = 3),
  default_locale text NOT NULL DEFAULT 'en'
    CONSTRAINT chk_org_locale CHECK (default_locale IN ('en', 'hi', 'kn')),
  date_format text NOT NULL DEFAULT 'DD/MM/YYYY',
  time_format text NOT NULL DEFAULT '24h',
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 3. User Profiles (1:1 with Supabase auth.users)
CREATE TABLE IF NOT EXISTS public.user_profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  preferred_locale text NOT NULL DEFAULT 'en'
    CONSTRAINT chk_user_locale CHECK (preferred_locale IN ('en', 'hi', 'kn')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 4. Platform Admins (Super Admins)
CREATE TABLE IF NOT EXISTS public.platform_admins (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  granted_by uuid REFERENCES auth.users(id),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- 5. Platform Global Configuration (no raw secrets stored)
CREATE TABLE IF NOT EXISTS public.platform_config (
  id text PRIMARY KEY DEFAULT 'global',
  version text NOT NULL DEFAULT 'v1.0.0',
  environment text NOT NULL DEFAULT 'development'
    CONSTRAINT chk_platform_env CHECK (environment IN ('development', 'staging', 'production')),
  slm_enabled boolean NOT NULL DEFAULT true,
  maintenance_mode boolean NOT NULL DEFAULT false,
  maintenance_message text NOT NULL DEFAULT 'Scheduled platform maintenance is currently inactive.',
  general_settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  notification_settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  reminder_settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  security_settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  localization_settings jsonb NOT NULL DEFAULT '{"defaultLocale":"en","fallbackLocale":"en","supportedLocales":["en","hi","kn"]}'::jsonb,
  updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- 6. Role Permissions Matrix
CREATE TABLE IF NOT EXISTS public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role public.user_role NOT NULL,
  permission text NOT NULL,
  description text,
  UNIQUE (role, permission)
);

-- 7. Organization Members (User <-> Organization <-> Role)
CREATE TABLE IF NOT EXISTS public.organization_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.user_role NOT NULL
    CONSTRAINT chk_org_member_role CHECK (role IN ('org_admin', 'nurse_caregiver', 'patient_family')),
  assigned_unit text,
  status text NOT NULL DEFAULT 'active'
    CONSTRAINT chk_member_status CHECK (status IN ('active', 'inactive')),
  joined_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organization_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_org_members_user ON public.organization_members(user_id);
CREATE INDEX IF NOT EXISTS idx_org_members_org_role ON public.organization_members(organization_id, role);

-- 8. Organization Invitations
CREATE TABLE IF NOT EXISTS public.organization_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  email text NOT NULL,
  role public.user_role NOT NULL
    CONSTRAINT chk_invite_role CHECK (role IN ('org_admin', 'nurse_caregiver', 'patient_family')),
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending'
    CONSTRAINT chk_invite_status CHECK (status IN ('pending', 'accepted', 'expired', 'revoked')),
  invited_by uuid REFERENCES auth.users(id),
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_org_invites_org ON public.organization_invitations(organization_id, status);

-- 9. Organization Subscriptions
CREATE TABLE IF NOT EXISTS public.organization_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE CASCADE,
  plan text NOT NULL DEFAULT 'Standard',
  status text NOT NULL DEFAULT 'active'
    CONSTRAINT chk_sub_status CHECK (status IN ('trial', 'active', 'past_due', 'cancelled')),
  max_residents integer NOT NULL DEFAULT 100,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_org_subs_org ON public.organization_subscriptions(organization_id);
