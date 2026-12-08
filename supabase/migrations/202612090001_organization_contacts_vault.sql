-- =============================================================================
-- CareDose Migration 0011: Identity Vault Organization Contact PII
-- =============================================================================
-- Additive migration adding encrypted organization contact PII storage in
-- identity_vault, matching the AES-256-GCM envelope pattern used by
-- identity_vault.staff_identities.
-- =============================================================================

CREATE TABLE IF NOT EXISTS identity_vault.organization_contacts (
  organization_id uuid PRIMARY KEY REFERENCES public.organizations(id) ON DELETE CASCADE,
  contact_person_enc bytea NOT NULL
    CONSTRAINT chk_org_contact_person_aead_len CHECK (octet_length(contact_person_enc) >= 29),
  contact_email_enc bytea NOT NULL
    CONSTRAINT chk_org_contact_email_aead_len CHECK (octet_length(contact_email_enc) >= 29),
  contact_phone_enc bytea NOT NULL
    CONSTRAINT chk_org_contact_phone_aead_len CHECK (octet_length(contact_phone_enc) >= 29),
  dek_wrapped bytea NOT NULL
    CONSTRAINT chk_org_contact_dek_wrapped_len CHECK (octet_length(dek_wrapped) >= 16),
  encryption_key_id text NOT NULL
    CONSTRAINT chk_org_contact_enc_key_id_nonempty CHECK (length(btrim(encryption_key_id)) > 0),
  encryption_key_version integer NOT NULL DEFAULT 1
    CONSTRAINT chk_org_contact_enc_key_version CHECK (encryption_key_version >= 1),
  encryption_alg text NOT NULL DEFAULT 'aes-256-gcm'
    CONSTRAINT chk_org_contact_enc_alg CHECK (encryption_alg = 'aes-256-gcm'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

REVOKE ALL PRIVILEGES ON TABLE identity_vault.organization_contacts FROM PUBLIC, anon, authenticated;
ALTER TABLE identity_vault.organization_contacts ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity_vault.organization_contacts FORCE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc
    WHERE proname = 'set_updated_at'
      AND pronamespace = 'public'::regnamespace
  ) THEN
    DROP TRIGGER IF EXISTS trg_org_contacts_updated_at ON identity_vault.organization_contacts;
    CREATE TRIGGER trg_org_contacts_updated_at
      BEFORE UPDATE ON identity_vault.organization_contacts
      FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
  END IF;
END $$;
