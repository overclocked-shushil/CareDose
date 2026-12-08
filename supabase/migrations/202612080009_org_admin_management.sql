-- =============================================================================
-- CareDose Migration 0009: Organization Admin Management & Identity Vault Staff PII
-- =============================================================================
-- Additive, non-destructive migration extending existing tables:
--   - public.organizations
--   - public.user_profiles
--   - public.organization_members
--   - identity_vault.staff_identities (AES-256-GCM envelope-encrypted PII)
-- =============================================================================

-- 1. Extend public.organizations with facility/registration metadata
ALTER TABLE public.organizations
  ADD COLUMN IF NOT EXISTS organization_type text NOT NULL DEFAULT 'old_age_home',
  ADD COLUMN IF NOT EXISTS registration_number text,
  ADD COLUMN IF NOT EXISTS contact_person text,
  ADD COLUMN IF NOT EXISTS contact_email text,
  ADD COLUMN IF NOT EXISTS contact_phone text,
  ADD COLUMN IF NOT EXISTS address text,
  ADD COLUMN IF NOT EXISTS city text,
  ADD COLUMN IF NOT EXISTS state text,
  ADD COLUMN IF NOT EXISTS pin_code text;

-- 2. Extend public.user_profiles with first-login password change flag
ALTER TABLE public.user_profiles
  ADD COLUMN IF NOT EXISTS must_change_password boolean NOT NULL DEFAULT false;

-- 3. Extend public.organization_members with created_at and primary admin guard
ALTER TABLE public.organization_members
  ADD COLUMN IF NOT EXISTS created_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN IF NOT EXISTS is_primary_admin boolean NOT NULL DEFAULT false;

-- Prevent duplicate active primary administrator per organization
CREATE UNIQUE INDEX IF NOT EXISTS uq_org_members_active_primary_admin
  ON public.organization_members(organization_id)
  WHERE (role = 'org_admin' AND status = 'active' AND is_primary_admin = true);

-- 4. Identity Vault: Encrypted Staff / Org Admin Contact PII
--    - Backend-only access via service_role; zero plaintext PII; zero keys in DB
--    - Matches AES-256-GCM envelope layout: [12-byte IV || ciphertext || 16-byte tag]
CREATE TABLE IF NOT EXISTS identity_vault.staff_identities (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE RESTRICT,
  email_enc bytea
    CONSTRAINT chk_staff_email_aead_len CHECK (email_enc IS NULL OR octet_length(email_enc) >= 28),
  mobile_enc bytea
    CONSTRAINT chk_staff_mobile_aead_len CHECK (mobile_enc IS NULL OR octet_length(mobile_enc) >= 28),
  dek_wrapped bytea NOT NULL
    CONSTRAINT chk_staff_dek_wrapped_len CHECK (octet_length(dek_wrapped) >= 16),
  encryption_key_id text NOT NULL
    CONSTRAINT chk_staff_enc_key_id_nonempty CHECK (length(btrim(encryption_key_id)) > 0),
  encryption_key_version integer NOT NULL DEFAULT 1
    CONSTRAINT chk_staff_enc_key_version CHECK (encryption_key_version >= 1),
  encryption_alg text NOT NULL DEFAULT 'aes-256-gcm'
    CONSTRAINT chk_staff_enc_alg CHECK (encryption_alg = 'aes-256-gcm'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_identity_vault_staff_org
  ON identity_vault.staff_identities(organization_id);

REVOKE ALL PRIVILEGES ON TABLE identity_vault.staff_identities FROM PUBLIC, anon, authenticated;
ALTER TABLE identity_vault.staff_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity_vault.staff_identities FORCE ROW LEVEL SECURITY;

-- Keep updated_at current using existing trigger function if present
DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'set_updated_at'
      AND pronamespace = 'public'::regnamespace
  ) THEN
    DROP TRIGGER IF EXISTS trg_staff_identities_updated_at ON identity_vault.staff_identities;
    CREATE TRIGGER trg_staff_identities_updated_at
      BEFORE UPDATE ON identity_vault.staff_identities
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;
