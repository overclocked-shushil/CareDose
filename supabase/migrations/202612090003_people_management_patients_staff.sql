-- =============================================================================
-- CareDose Migration 0013: People Management (Patients / Residents & Staff)
-- =============================================================================
-- Additive, non-destructive migration reusing existing schemas & tables:
--   - public.organizations, public.user_profiles, public.organization_members
--   - identity_vault.staff_identities (extended with encrypted staff PII)
--   - clinical (existing clinical schema; avoids duplicate clinical_zone schema)
--   - public.is_valid_caredose_health_id, public.is_org_member,
--     public.is_platform_admin, public.set_updated_at, public.prevent_mutation
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. public.organization_staff (Non-sensitive operational staff metadata)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.organization_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  user_id uuid UNIQUE REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  employee_id text NOT NULL,
  staff_role text NOT NULL
    CONSTRAINT chk_org_staff_role CHECK (
      staff_role IN ('registered_nurse', 'senior_nurse', 'caregiver', 'nursing_assistant')
    ),
  employment_status text NOT NULL DEFAULT 'active'
    CONSTRAINT chk_org_staff_status CHECK (
      employment_status IN ('active', 'inactive', 'on_leave')
    ),
  joining_date date NOT NULL,
  preferred_locale text NOT NULL DEFAULT 'en'
    CONSTRAINT chk_org_staff_locale CHECK (preferred_locale IN ('en', 'hi', 'kn')),
  assigned_shift text NOT NULL,
  verification_status text NOT NULL DEFAULT 'pending'
    CONSTRAINT chk_org_staff_verification CHECK (
      verification_status IN ('pending', 'verified', 'rejected', 'not_applicable')
    ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (org_id, employee_id),
  UNIQUE (id, org_id)
);

CREATE INDEX IF NOT EXISTS idx_org_staff_org_status
  ON public.organization_staff(org_id, employment_status);
CREATE INDEX IF NOT EXISTS idx_org_staff_org_role
  ON public.organization_staff(org_id, staff_role);

ALTER TABLE public.organization_staff ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_staff FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_staff_select ON public.organization_staff;
CREATE POLICY org_staff_select ON public.organization_staff FOR SELECT
  USING (
    public.is_platform_admin()
    OR public.is_org_member(org_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
  );

DROP POLICY IF EXISTS org_staff_manage ON public.organization_staff;
CREATE POLICY org_staff_manage ON public.organization_staff FOR ALL
  USING (
    public.is_platform_admin()
    OR public.is_org_member(org_id, ARRAY['org_admin']::public.user_role[])
  )
  WITH CHECK (
    public.is_platform_admin()
    OR public.is_org_member(org_id, ARRAY['org_admin']::public.user_role[])
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.organization_staff TO authenticated;
GRANT ALL ON TABLE public.organization_staff TO service_role;

DROP TRIGGER IF EXISTS trg_org_staff_updated ON public.organization_staff;
CREATE TRIGGER trg_org_staff_updated
  BEFORE UPDATE ON public.organization_staff
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. Extend identity_vault.staff_identities with encrypted nurse/caregiver PII
-- -----------------------------------------------------------------------------
ALTER TABLE identity_vault.staff_identities
  ADD COLUMN IF NOT EXISTS staff_id uuid UNIQUE REFERENCES public.organization_staff(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS full_name_enc bytea
    CONSTRAINT chk_staff_full_name_aead_len CHECK (full_name_enc IS NULL OR octet_length(full_name_enc) >= 28),
  ADD COLUMN IF NOT EXISTS dob_enc bytea
    CONSTRAINT chk_staff_dob_aead_len CHECK (dob_enc IS NULL OR octet_length(dob_enc) >= 28),
  ADD COLUMN IF NOT EXISTS gender_enc bytea
    CONSTRAINT chk_staff_gender_aead_len CHECK (gender_enc IS NULL OR octet_length(gender_enc) >= 28),
  ADD COLUMN IF NOT EXISTS residential_address_enc bytea
    CONSTRAINT chk_staff_addr_aead_len CHECK (residential_address_enc IS NULL OR octet_length(residential_address_enc) >= 28),
  ADD COLUMN IF NOT EXISTS city_enc bytea
    CONSTRAINT chk_staff_city_aead_len CHECK (city_enc IS NULL OR octet_length(city_enc) >= 28),
  ADD COLUMN IF NOT EXISTS state_enc bytea
    CONSTRAINT chk_staff_state_aead_len CHECK (state_enc IS NULL OR octet_length(state_enc) >= 28),
  ADD COLUMN IF NOT EXISTS pin_code_enc bytea
    CONSTRAINT chk_staff_pin_aead_len CHECK (pin_code_enc IS NULL OR octet_length(pin_code_enc) >= 28),
  ADD COLUMN IF NOT EXISTS emergency_contact_name_enc bytea
    CONSTRAINT chk_staff_ec_name_aead_len CHECK (emergency_contact_name_enc IS NULL OR octet_length(emergency_contact_name_enc) >= 28),
  ADD COLUMN IF NOT EXISTS emergency_contact_mobile_enc bytea
    CONSTRAINT chk_staff_ec_mobile_aead_len CHECK (emergency_contact_mobile_enc IS NULL OR octet_length(emergency_contact_mobile_enc) >= 28),
  ADD COLUMN IF NOT EXISTS emergency_contact_relationship_enc bytea
    CONSTRAINT chk_staff_ec_rel_aead_len CHECK (emergency_contact_relationship_enc IS NULL OR octet_length(emergency_contact_relationship_enc) >= 28),
  ADD COLUMN IF NOT EXISTS qualification_enc bytea
    CONSTRAINT chk_staff_qual_aead_len CHECK (qualification_enc IS NULL OR octet_length(qualification_enc) >= 28),
  ADD COLUMN IF NOT EXISTS qualification_institution_enc bytea
    CONSTRAINT chk_staff_qual_inst_aead_len CHECK (qualification_institution_enc IS NULL OR octet_length(qualification_institution_enc) >= 28),
  ADD COLUMN IF NOT EXISTS qualification_completion_year_enc bytea
    CONSTRAINT chk_staff_qual_year_aead_len CHECK (qualification_completion_year_enc IS NULL OR octet_length(qualification_completion_year_enc) >= 28),
  ADD COLUMN IF NOT EXISTS professional_registration_number_enc bytea
    CONSTRAINT chk_staff_reg_num_aead_len CHECK (professional_registration_number_enc IS NULL OR octet_length(professional_registration_number_enc) >= 28),
  ADD COLUMN IF NOT EXISTS registration_council_enc bytea
    CONSTRAINT chk_staff_reg_council_aead_len CHECK (registration_council_enc IS NULL OR octet_length(registration_council_enc) >= 28),
  ADD COLUMN IF NOT EXISTS registration_state_enc bytea
    CONSTRAINT chk_staff_reg_state_aead_len CHECK (registration_state_enc IS NULL OR octet_length(registration_state_enc) >= 28),
  ADD COLUMN IF NOT EXISTS verification_status text NOT NULL DEFAULT 'pending'
    CONSTRAINT chk_staff_vault_verification CHECK (
      verification_status IN ('pending', 'verified', 'rejected', 'not_applicable')
    );

-- -----------------------------------------------------------------------------
-- 3. clinical.patient_records (De-identified operational & care records)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS clinical.patient_records (
  health_id text PRIMARY KEY
    CONSTRAINT chk_patient_rec_health_id CHECK (public.is_valid_caredose_health_id(health_id)),
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  admission_date date NOT NULL,
  patient_status text NOT NULL DEFAULT 'active'
    CONSTRAINT chk_patient_rec_status CHECK (
      patient_status IN ('pending_registration', 'active', 'inactive', 'discharged')
    ),
  room_number text NOT NULL,
  bed_number text NOT NULL,
  preferred_locale text NOT NULL DEFAULT 'en'
    CONSTRAINT chk_patient_rec_locale CHECK (preferred_locale IN ('en', 'hi', 'kn')),
  accessibility_requirements text NOT NULL,
  assigned_staff_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (health_id, org_id),
  CONSTRAINT fk_patient_records_assigned_staff
    FOREIGN KEY (assigned_staff_id, org_id)
    REFERENCES public.organization_staff(id, org_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_clinical_patient_records_org_status
  ON clinical.patient_records(org_id, patient_status);
CREATE INDEX IF NOT EXISTS idx_clinical_patient_records_staff
  ON clinical.patient_records(org_id, assigned_staff_id);

ALTER TABLE clinical.patient_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.patient_records FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS patient_records_select ON clinical.patient_records;
CREATE POLICY patient_records_select ON clinical.patient_records FOR SELECT
  USING (
    public.is_platform_admin()
    OR public.is_org_member(org_id, ARRAY['org_admin']::public.user_role[])
    OR (
      public.is_org_member(org_id, ARRAY['nurse_caregiver']::public.user_role[])
      AND EXISTS (
        SELECT 1
        FROM public.organization_staff s
        WHERE s.id = clinical.patient_records.assigned_staff_id
          AND s.user_id = auth.uid()
          AND s.org_id = clinical.patient_records.org_id
          AND s.employment_status = 'active'
      )
    )
  );

DROP POLICY IF EXISTS patient_records_manage ON clinical.patient_records;
CREATE POLICY patient_records_manage ON clinical.patient_records FOR ALL
  USING (
    public.is_platform_admin()
    OR public.is_org_member(org_id, ARRAY['org_admin']::public.user_role[])
  )
  WITH CHECK (
    public.is_platform_admin()
    OR public.is_org_member(org_id, ARRAY['org_admin']::public.user_role[])
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE clinical.patient_records TO authenticated;
GRANT ALL ON TABLE clinical.patient_records TO service_role;

DROP TRIGGER IF EXISTS trg_clinical_patient_records_updated ON clinical.patient_records;
CREATE TRIGGER trg_clinical_patient_records_updated
  BEFORE UPDATE ON clinical.patient_records
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. identity_vault.patient_identities (Encrypted patient PII)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS identity_vault.patient_identities (
  health_id text PRIMARY KEY REFERENCES clinical.patient_records(health_id) ON DELETE RESTRICT,
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  full_legal_name_enc bytea NOT NULL
    CONSTRAINT chk_pat_full_name_aead_len CHECK (octet_length(full_legal_name_enc) >= 29),
  preferred_name_enc bytea NOT NULL
    CONSTRAINT chk_pat_pref_name_aead_len CHECK (octet_length(preferred_name_enc) >= 29),
  dob_enc bytea NOT NULL
    CONSTRAINT chk_pat_dob_aead_len CHECK (octet_length(dob_enc) >= 29),
  gender_enc bytea NOT NULL
    CONSTRAINT chk_pat_gender_aead_len CHECK (octet_length(gender_enc) >= 29),
  mobile_enc bytea NOT NULL
    CONSTRAINT chk_pat_mobile_aead_len CHECK (octet_length(mobile_enc) >= 29),
  email_enc bytea NOT NULL
    CONSTRAINT chk_pat_email_aead_len CHECK (octet_length(email_enc) >= 29),
  residential_address_enc bytea NOT NULL
    CONSTRAINT chk_pat_addr_aead_len CHECK (octet_length(residential_address_enc) >= 29),
  city_enc bytea NOT NULL
    CONSTRAINT chk_pat_city_aead_len CHECK (octet_length(city_enc) >= 29),
  state_enc bytea NOT NULL
    CONSTRAINT chk_pat_state_aead_len CHECK (octet_length(state_enc) >= 29),
  pin_code_enc bytea NOT NULL
    CONSTRAINT chk_pat_pin_aead_len CHECK (octet_length(pin_code_enc) >= 29),
  emergency_contact_name_enc bytea NOT NULL
    CONSTRAINT chk_pat_ec_name_aead_len CHECK (octet_length(emergency_contact_name_enc) >= 29),
  emergency_contact_mobile_enc bytea NOT NULL
    CONSTRAINT chk_pat_ec_mobile_aead_len CHECK (octet_length(emergency_contact_mobile_enc) >= 29),
  emergency_contact_relationship_enc bytea NOT NULL
    CONSTRAINT chk_pat_ec_rel_aead_len CHECK (octet_length(emergency_contact_relationship_enc) >= 29),
  dek_wrapped bytea NOT NULL
    CONSTRAINT chk_pat_dek_wrapped_len CHECK (octet_length(dek_wrapped) >= 16),
  encryption_key_id text NOT NULL
    CONSTRAINT chk_pat_enc_key_id_nonempty CHECK (length(btrim(encryption_key_id)) > 0),
  encryption_key_version integer NOT NULL DEFAULT 1
    CONSTRAINT chk_pat_enc_key_version CHECK (encryption_key_version >= 1),
  encryption_alg text NOT NULL DEFAULT 'aes-256-gcm'
    CONSTRAINT chk_pat_enc_alg CHECK (encryption_alg = 'aes-256-gcm'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_identity_vault_patient_identities_org
  ON identity_vault.patient_identities(org_id);

REVOKE ALL PRIVILEGES ON TABLE identity_vault.patient_identities FROM PUBLIC, anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE identity_vault.patient_identities TO service_role;
ALTER TABLE identity_vault.patient_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity_vault.patient_identities FORCE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_vault_patient_identities_updated ON identity_vault.patient_identities;
CREATE TRIGGER trg_vault_patient_identities_updated
  BEFORE UPDATE ON identity_vault.patient_identities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- -----------------------------------------------------------------------------
-- 5. identity_vault.patient_authorizations (Append-only consent & rep history)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS identity_vault.patient_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  health_id text NOT NULL REFERENCES clinical.patient_records(health_id) ON DELETE RESTRICT,
  org_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  authorization_status text NOT NULL
    CONSTRAINT chk_pat_auth_status CHECK (
      authorization_status IN ('patient_consented', 'representative_authorized', 'pending', 'revoked')
    ),
  authorization_type text NOT NULL
    CONSTRAINT chk_pat_auth_type CHECK (
      authorization_type IN (
        'self_consent',
        'legal_guardian',
        'power_of_attorney',
        'court_appointed',
        'next_of_kin_documented'
      )
    ),
  representative_name_enc bytea
    CONSTRAINT chk_pat_rep_name_aead_len CHECK (representative_name_enc IS NULL OR octet_length(representative_name_enc) >= 28),
  representative_relationship_enc bytea
    CONSTRAINT chk_pat_rep_rel_aead_len CHECK (representative_relationship_enc IS NULL OR octet_length(representative_relationship_enc) >= 28),
  representative_contact_enc bytea
    CONSTRAINT chk_pat_rep_contact_aead_len CHECK (representative_contact_enc IS NULL OR octet_length(representative_contact_enc) >= 28),
  authorization_record_reference text NOT NULL,
  dek_wrapped bytea NOT NULL
    CONSTRAINT chk_pat_auth_dek_wrapped_len CHECK (octet_length(dek_wrapped) >= 16),
  encryption_key_id text NOT NULL
    CONSTRAINT chk_pat_auth_enc_key_id_nonempty CHECK (length(btrim(encryption_key_id)) > 0),
  encryption_key_version integer NOT NULL DEFAULT 1
    CONSTRAINT chk_pat_auth_enc_key_version CHECK (encryption_key_version >= 1),
  encryption_alg text NOT NULL DEFAULT 'aes-256-gcm'
    CONSTRAINT chk_pat_auth_enc_alg CHECK (encryption_alg = 'aes-256-gcm'),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid NOT NULL REFERENCES auth.users(id)
);

CREATE INDEX IF NOT EXISTS idx_identity_vault_patient_auth_health_time
  ON identity_vault.patient_authorizations(health_id, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_identity_vault_patient_auth_org
  ON identity_vault.patient_authorizations(org_id, recorded_at DESC);

REVOKE ALL PRIVILEGES ON TABLE identity_vault.patient_authorizations FROM PUBLIC, anon, authenticated;
GRANT ALL PRIVILEGES ON TABLE identity_vault.patient_authorizations TO service_role;
ALTER TABLE identity_vault.patient_authorizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity_vault.patient_authorizations FORCE ROW LEVEL SECURITY;

DROP TRIGGER IF EXISTS trg_patient_authorizations_immutable ON identity_vault.patient_authorizations;
CREATE TRIGGER trg_patient_authorizations_immutable
  BEFORE UPDATE OR DELETE ON identity_vault.patient_authorizations
  FOR EACH ROW EXECUTE FUNCTION public.prevent_mutation();

NOTIFY pgrst, 'reload schema';
