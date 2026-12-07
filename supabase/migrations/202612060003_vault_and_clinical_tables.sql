-- =============================================================================
-- CareDose Migration 0003 (Final Targeted Corrections):
--   Identity Vault (AES-256-GCM Envelope-Encrypted DPDP PII)
--   & De-Identified Clinical Zone (Tenant-Scoped by organization_id + health_id)
-- =============================================================================
-- Pre-conditions (already applied in Cloud):
--   - Migration 0001: schemas (identity_vault, clinical, audit, ops) & enums
--   - Migration 0002: public.organizations(id) and platform/org tables
-- Safety guarantees:
--   - Zero destructive DDL (no DROP, TRUNCATE, or schema modifications)
--   - Does not touch Supabase internal `vault` schema
--   - Uses ON DELETE RESTRICT on organization_id and historical/audit FKs
--     to prevent accidental cascading deletion of identity or clinical records
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. HEALTH ID CHECK-DIGIT VALIDATOR (Format: CD-XXXX-XXXX-XXXX)
--    11 payload chars [0-9A-Z] + 12th Mod-36 weighted check character (weights 1,3)
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_valid_caredose_health_id(p_health_id text)
RETURNS boolean
LANGUAGE plpgsql
IMMUTABLE
STRICT
SET search_path = pg_catalog, public
AS $$
DECLARE
  v_clean text;
  v_alphabet constant text := '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  v_sum integer := 0;
  v_weight integer;
  v_char text;
  v_val integer;
  v_expected_idx integer;
  i integer;
BEGIN
  IF p_health_id !~ '^CD-[A-Z0-9]{4}-[A-Z0-9]{4}-[A-Z0-9]{4}$' THEN
    RETURN false;
  END IF;

  v_clean := replace(substring(p_health_id from 4), '-', '');
  IF length(v_clean) <> 12 THEN
    RETURN false;
  END IF;

  FOR i IN 1..11 LOOP
    v_char := substr(v_clean, i, 1);
    v_val := strpos(v_alphabet, v_char) - 1;
    IF v_val < 0 THEN
      RETURN false;
    END IF;
    v_weight := CASE WHEN (i % 2) = 1 THEN 1 ELSE 3 END;
    v_sum := v_sum + (v_val * v_weight);
  END LOOP;

  v_expected_idx := (36 - (v_sum % 36)) % 36;
  RETURN substr(v_clean, 12, 1) = substr(v_alphabet, v_expected_idx + 1, 1);
END;
$$;

-- -----------------------------------------------------------------------------
-- 2. IDENTITY_VAULT SCHEMA (Restricted Envelope-Encrypted PII Zone)
--    - Backend-only access; excluded from PostgREST Data API (config.toml)
--    - Zero plaintext PII; zero encryption keys stored in PostgreSQL
--    - AES-256-GCM byte layout: [12-byte IV || ciphertext || 16-byte GCM tag]
--      Minimum length = 28 bytes (29+ bytes for non-empty full_name_enc)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS identity_vault.resident_identities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  health_id text NOT NULL UNIQUE
    CONSTRAINT chk_vault_health_id CHECK (public.is_valid_caredose_health_id(health_id)),
  masked_health_id text NOT NULL
    CONSTRAINT chk_vault_masked_health_id CHECK (masked_health_id ~ '^CD-[•*X]{4}-[•*X]{4}-[A-Z0-9]{4}$'),

  -- Envelope-encrypted PII (AES-256-GCM: 12B IV + ciphertext + 16B auth tag)
  full_name_enc bytea NOT NULL
    CONSTRAINT chk_full_name_aead_len CHECK (octet_length(full_name_enc) >= 29),
  dob_enc bytea
    CONSTRAINT chk_dob_aead_len CHECK (dob_enc IS NULL OR octet_length(dob_enc) >= 28),
  emergency_contact_name_enc bytea
    CONSTRAINT chk_ec_name_aead_len CHECK (emergency_contact_name_enc IS NULL OR octet_length(emergency_contact_name_enc) >= 28),
  emergency_contact_phone_enc bytea
    CONSTRAINT chk_ec_phone_aead_len CHECK (emergency_contact_phone_enc IS NULL OR octet_length(emergency_contact_phone_enc) >= 28),

  dek_wrapped bytea NOT NULL
    CONSTRAINT chk_dek_wrapped_len CHECK (octet_length(dek_wrapped) >= 16),
  encryption_key_id text NOT NULL
    CONSTRAINT chk_enc_key_id_nonempty CHECK (length(btrim(encryption_key_id)) > 0),
  encryption_key_version integer NOT NULL DEFAULT 1
    CONSTRAINT chk_enc_key_version CHECK (encryption_key_version >= 1),
  encryption_alg text NOT NULL DEFAULT 'aes-256-gcm'
    CONSTRAINT chk_enc_alg CHECK (encryption_alg = 'aes-256-gcm'),
  pii_blind_index_hmac text,

  unit_bed_code text NOT NULL,
  status text NOT NULL DEFAULT 'active'
    CONSTRAINT chk_resident_status CHECK (status IN ('active', 'discharged', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, organization_id, health_id),
  UNIQUE (organization_id, masked_health_id)
);

CREATE INDEX IF NOT EXISTS idx_identity_vault_residents_org
  ON identity_vault.resident_identities(organization_id, status);
CREATE INDEX IF NOT EXISTS idx_identity_vault_residents_hmac
  ON identity_vault.resident_identities(organization_id, pii_blind_index_hmac)
  WHERE pii_blind_index_hmac IS NOT NULL;

CREATE TABLE IF NOT EXISTS identity_vault.family_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  resident_vault_id uuid NOT NULL,
  health_id text NOT NULL
    CONSTRAINT chk_consent_health_id CHECK (public.is_valid_caredose_health_id(health_id)),
  family_user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  relationship text,
  consent_status text NOT NULL DEFAULT 'active'
    CONSTRAINT chk_consent_status CHECK (consent_status IN ('active', 'revoked', 'expired')),
  granted_by uuid REFERENCES auth.users(id),
  granted_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  CONSTRAINT fk_family_consents_resident_composite
    FOREIGN KEY (resident_vault_id, organization_id, health_id)
    REFERENCES identity_vault.resident_identities(id, organization_id, health_id)
    ON DELETE RESTRICT,
  UNIQUE (organization_id, health_id, family_user_id)
);

CREATE INDEX IF NOT EXISTS idx_identity_vault_consents_user
  ON identity_vault.family_consents(family_user_id, consent_status);
CREATE INDEX IF NOT EXISTS idx_identity_vault_consents_health_id
  ON identity_vault.family_consents(organization_id, health_id, consent_status);

-- -----------------------------------------------------------------------------
-- 3. CLINICAL SCHEMA (De-Identified Operational & Recordkeeping Zone)
--    - Keyed by (organization_id, health_id) — NO FK to identity_vault UUIDs
--    - No unit_bed_code quasi-identifiers, no resident names, no staff names
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS clinical.medication_schedules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  health_id text NOT NULL
    CONSTRAINT chk_sched_health_id CHECK (public.is_valid_caredose_health_id(health_id)),
  medication_name text NOT NULL,
  dose_label text NOT NULL,
  prescribing_clinician_ref text NOT NULL,
  scheduled_window text NOT NULL
    CONSTRAINT chk_sched_window CHECK (scheduled_window IN ('Morning', 'Afternoon', 'Evening')),
  scheduled_time_ist time NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  operational_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, organization_id, health_id)
);

CREATE INDEX IF NOT EXISTS idx_med_schedules_org_health
  ON clinical.medication_schedules(organization_id, health_id, is_active);

-- APPEND-ONLY Medication Administration Events (MAR)
CREATE TABLE IF NOT EXISTS clinical.medication_administration_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  schedule_id uuid,
  health_id text NOT NULL
    CONSTRAINT chk_mar_health_id CHECK (public.is_valid_caredose_health_id(health_id)),
  medication_name text NOT NULL,
  dose_label text NOT NULL,
  scheduled_window text NOT NULL
    CONSTRAINT chk_mar_window CHECK (scheduled_window IN ('Morning', 'Afternoon', 'Evening')),
  scheduled_at timestamptz NOT NULL,
  status clinical.medication_status NOT NULL,
  recorded_by uuid REFERENCES auth.users(id),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  operational_notes text,
  event_history jsonb NOT NULL DEFAULT '[]'::jsonb,
  CONSTRAINT fk_mar_schedule_tenant_resident
    FOREIGN KEY (schedule_id, organization_id, health_id)
    REFERENCES clinical.medication_schedules(id, organization_id, health_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_mar_org_date
  ON clinical.medication_administration_events(organization_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_mar_health_status
  ON clinical.medication_administration_events(organization_id, health_id, status);

-- Staff-recorded vitals log (non-diagnostic recordkeeping)
CREATE TABLE IF NOT EXISTS clinical.vital_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  health_id text NOT NULL
    CONSTRAINT chk_vitals_health_id CHECK (public.is_valid_caredose_health_id(health_id)),
  label text NOT NULL,
  value_text text NOT NULL,
  recorded_by uuid REFERENCES auth.users(id),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  operational_note text
);

CREATE INDEX IF NOT EXISTS idx_vitals_org_health
  ON clinical.vital_logs(organization_id, health_id, recorded_at DESC);

-- Staff Shift Slots
CREATE TABLE IF NOT EXISTS clinical.staff_shifts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  shift_name text NOT NULL,
  shift_window clinical.shift_window NOT NULL,
  shift_date date NOT NULL,
  time_range text NOT NULL,
  assigned_unit text NOT NULL,
  status text NOT NULL DEFAULT 'upcoming'
    CONSTRAINT chk_staff_shift_status CHECK (status IN ('on_shift', 'upcoming', 'unassigned', 'completed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_staff_shifts_org_date
  ON clinical.staff_shifts(organization_id, shift_date, shift_window);

-- Facility Inventory
CREATE TABLE IF NOT EXISTS clinical.inventory_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  item_name text NOT NULL,
  category text NOT NULL,
  unit text NOT NULL,
  storage_unit text NOT NULL,
  current_stock integer NOT NULL DEFAULT 0 CONSTRAINT chk_stock_nonneg CHECK (current_stock >= 0),
  reorder_threshold integer NOT NULL DEFAULT 10 CONSTRAINT chk_thresh_nonneg CHECK (reorder_threshold >= 0),
  alert_state clinical.inventory_alert_state NOT NULL DEFAULT 'OK',
  last_updated_by uuid REFERENCES auth.users(id),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_inventory_org_alert
  ON clinical.inventory_items(organization_id, alert_state);

-- Care Updates (Family-visible informational communication)
CREATE TABLE IF NOT EXISTS clinical.care_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  health_id text
    CONSTRAINT chk_care_update_health_id CHECK (health_id IS NULL OR public.is_valid_caredose_health_id(health_id)),
  category text NOT NULL
    CONSTRAINT chk_care_update_cat CHECK (category IN (
      'Medication Schedule Update',
      'Administration Record Update',
      'Routine Care Update',
      'Care Team Update',
      'General Facility Update'
    )),
  title text NOT NULL,
  short_description text NOT NULL,
  full_description text NOT NULL,
  related_reference text,
  pii_scrubbed boolean NOT NULL DEFAULT false, -- Backend attestation flag only; not proof of NLP redaction
  author_id uuid REFERENCES auth.users(id),
  published_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_care_updates_org_pub
  ON clinical.care_updates(organization_id, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_care_updates_org_health
  ON clinical.care_updates(organization_id, health_id, published_at DESC)
  WHERE health_id IS NOT NULL;

-- User Notifications
CREATE TABLE IF NOT EXISTS clinical.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  recipient_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  health_id text
    CONSTRAINT chk_notif_health_id CHECK (health_id IS NULL OR public.is_valid_caredose_health_id(health_id)),
  category text NOT NULL,
  severity text NOT NULL DEFAULT 'info'
    CONSTRAINT chk_notif_severity CHECK (severity IN ('info', 'warning', 'critical')),
  title text NOT NULL,
  detail text NOT NULL,
  related_reference text,
  is_read boolean NOT NULL DEFAULT false,
  read_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_read
  ON clinical.notifications(recipient_user_id, is_read, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_org_health
  ON clinical.notifications(organization_id, health_id, created_at DESC)
  WHERE health_id IS NOT NULL;

-- Operational Alerts (Org & Nurse)
CREATE TABLE IF NOT EXISTS clinical.operational_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  health_id text
    CONSTRAINT chk_op_alert_health_id CHECK (health_id IS NULL OR public.is_valid_caredose_health_id(health_id)),
  category text NOT NULL,
  severity text NOT NULL DEFAULT 'warning'
    CONSTRAINT chk_op_alert_severity CHECK (severity IN ('primary', 'warning', 'error')),
  title text NOT NULL,
  target_reference text NOT NULL,
  detail text NOT NULL,
  status text NOT NULL DEFAULT 'open'
    CONSTRAINT chk_op_alert_status CHECK (status IN ('open', 'follow_up_required', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolved_by uuid REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS idx_op_alerts_org_status
  ON clinical.operational_alerts(organization_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_op_alerts_org_health
  ON clinical.operational_alerts(organization_id, health_id, status)
  WHERE health_id IS NOT NULL;

-- Shift Handover Drafts
CREATE TABLE IF NOT EXISTS clinical.handover_drafts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  shift_window clinical.shift_window NOT NULL,
  shift_date date NOT NULL,
  status clinical.handover_status NOT NULL DEFAULT 'draft',
  reviewed_by uuid REFERENCES auth.users(id),
  reviewed_at timestamptz,
  acknowledged_by uuid REFERENCES auth.users(id),
  acknowledged_at timestamptz,
  published_to_family boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (id, organization_id)
);

CREATE INDEX IF NOT EXISTS idx_handover_drafts_org_window
  ON clinical.handover_drafts(organization_id, shift_date DESC, shift_window);

-- Handover Entries (de-identified; no resident_display_name, no unit_bed_code, no raw notes)
CREATE TABLE IF NOT EXISTS clinical.handover_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id uuid NOT NULL,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  health_id text NOT NULL
    CONSTRAINT chk_handover_health_id CHECK (public.is_valid_caredose_health_id(health_id)),
  medication_events jsonb NOT NULL DEFAULT '[]'::jsonb,
  deidentified_summary text,
  observation_source_hash text,
  attention_keywords text[] NOT NULL DEFAULT '{}',
  ai_meta jsonb,
  human_edited boolean NOT NULL DEFAULT false,
  original_ai_summary text,
  family_visible_text text,
  pii_scrubbed boolean NOT NULL DEFAULT false, -- Backend attestation flag only; not proof of NLP redaction
  CONSTRAINT fk_handover_entries_draft_org
    FOREIGN KEY (draft_id, organization_id)
    REFERENCES clinical.handover_drafts(id, organization_id)
    ON DELETE RESTRICT,
  UNIQUE (draft_id, health_id)
);

CREATE INDEX IF NOT EXISTS idx_handover_entries_draft
  ON clinical.handover_entries(draft_id);
CREATE INDEX IF NOT EXISTS idx_handover_entries_org_health
  ON clinical.handover_entries(organization_id, health_id);

-- APPEND-ONLY Handover Version Snapshots
CREATE TABLE IF NOT EXISTS clinical.handover_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  draft_id uuid NOT NULL,
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  version integer NOT NULL CHECK (version >= 1),
  edited_by uuid REFERENCES auth.users(id),
  edited_by_role public.user_role NOT NULL,
  edited_at timestamptz NOT NULL DEFAULT now(),
  entries jsonb NOT NULL,
  note text,
  CONSTRAINT fk_handover_versions_draft_org
    FOREIGN KEY (draft_id, organization_id)
    REFERENCES clinical.handover_drafts(id, organization_id)
    ON DELETE RESTRICT,
  UNIQUE (draft_id, version)
);

CREATE INDEX IF NOT EXISTS idx_handover_versions_draft
  ON clinical.handover_versions(draft_id, version DESC);
