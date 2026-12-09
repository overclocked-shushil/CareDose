-- =============================================================================
-- CareDose Migration 0014: Nurse & Patient/Family Portal Operational Fields
-- =============================================================================
-- Additive, non-destructive migration reusing existing schemas & tables:
--   - clinical.patient_records (patient_user_id for self-access + RLS)
--   - clinical.operational_alerts (assignee, acknowledgement, escalation)
--   - clinical.inventory_items (expiry_date) + clinical.inventory_movements
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Link patient_user_id on clinical.patient_records for self-service portal
-- -----------------------------------------------------------------------------
ALTER TABLE clinical.patient_records
  ADD COLUMN IF NOT EXISTS patient_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_clinical_patient_records_patient_user
  ON clinical.patient_records(org_id, patient_user_id)
  WHERE patient_user_id IS NOT NULL;

DROP POLICY IF EXISTS patient_records_select ON clinical.patient_records;
CREATE POLICY patient_records_select ON clinical.patient_records FOR SELECT
  USING (
    public.is_platform_admin()
    OR public.is_org_member(org_id, ARRAY['org_admin']::public.user_role[])
    OR (
      public.is_org_member(org_id, ARRAY['patient_family']::public.user_role[])
      AND (
        patient_user_id = auth.uid()
        OR identity_vault.has_family_consent(org_id, health_id)
      )
    )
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

-- -----------------------------------------------------------------------------
-- 2. Extend clinical.operational_alerts with assignee, acknowledgement & escalation
-- -----------------------------------------------------------------------------
ALTER TABLE clinical.operational_alerts
  ADD COLUMN IF NOT EXISTS assigned_to uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS acknowledged_at timestamptz,
  ADD COLUMN IF NOT EXISTS acknowledged_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS escalation_status text NOT NULL DEFAULT 'none'
    CONSTRAINT chk_op_alert_escalation CHECK (
      escalation_status IN ('none', 'pending', 'escalated', 'acknowledged')
    );

CREATE INDEX IF NOT EXISTS idx_op_alerts_assigned
  ON clinical.operational_alerts(organization_id, assigned_to, status)
  WHERE assigned_to IS NOT NULL;

-- -----------------------------------------------------------------------------
-- 3. Extend clinical.inventory_items with expiry_date & append-only movements
-- -----------------------------------------------------------------------------
ALTER TABLE clinical.inventory_items
  ADD COLUMN IF NOT EXISTS expiry_date date;

DO $$
BEGIN
  ALTER TABLE clinical.inventory_items
    ADD CONSTRAINT uq_inventory_items_id_org UNIQUE (id, organization_id);
EXCEPTION
  WHEN duplicate_object THEN NULL;
END $$;

CREATE TABLE IF NOT EXISTS clinical.inventory_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  item_id uuid NOT NULL,
  delta integer NOT NULL CHECK (delta <> 0),
  movement_type text NOT NULL
    CONSTRAINT chk_inv_movement_type CHECK (
      movement_type IN ('restock', 'dispensed', 'adjustment', 'expired')
    ),
  note text,
  recorded_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT fk_inventory_movements_item_org
    FOREIGN KEY (item_id, organization_id)
    REFERENCES clinical.inventory_items(id, organization_id)
    ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_inventory_movements_item
  ON clinical.inventory_movements(organization_id, item_id, recorded_at DESC);

ALTER TABLE clinical.inventory_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.inventory_movements FORCE ROW LEVEL SECURITY;

REVOKE ALL PRIVILEGES ON TABLE clinical.inventory_movements FROM PUBLIC, anon;
GRANT SELECT, INSERT ON TABLE clinical.inventory_movements TO authenticated;
GRANT ALL PRIVILEGES ON TABLE clinical.inventory_movements TO service_role;

DROP POLICY IF EXISTS inventory_movements_select ON clinical.inventory_movements;
CREATE POLICY inventory_movements_select ON clinical.inventory_movements FOR SELECT
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

DROP POLICY IF EXISTS inventory_movements_insert ON clinical.inventory_movements;
CREATE POLICY inventory_movements_insert ON clinical.inventory_movements FOR INSERT
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

DROP TRIGGER IF EXISTS trg_inventory_movements_immutable ON clinical.inventory_movements;
CREATE TRIGGER trg_inventory_movements_immutable
  BEFORE UPDATE OR DELETE ON clinical.inventory_movements
  FOR EACH ROW EXECUTE FUNCTION public.prevent_mutation();

NOTIFY pgrst, 'reload schema';
