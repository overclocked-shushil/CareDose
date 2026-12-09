-- =============================================================================
-- Migration: 202612090005_medication_schedule_fields.sql
-- Additive fields for Org Admin Medication Schedule management & stricter RLS
-- =============================================================================

ALTER TABLE clinical.medication_schedules
  ADD COLUMN IF NOT EXISTS frequency_label text NOT NULL DEFAULT 'Once Daily',
  ADD COLUMN IF NOT EXISTS start_date date NOT NULL DEFAULT CURRENT_DATE,
  ADD COLUMN IF NOT EXISTS end_date date,
  ADD COLUMN IF NOT EXISTS created_by uuid REFERENCES auth.users(id),
  ADD COLUMN IF NOT EXISTS updated_by uuid REFERENCES auth.users(id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_sched_date_range'
      AND conrelid = 'clinical.medication_schedules'::regclass
  ) THEN
    ALTER TABLE clinical.medication_schedules
      ADD CONSTRAINT chk_sched_date_range
      CHECK (end_date IS NULL OR end_date >= start_date);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_med_schedules_org_dates
  ON clinical.medication_schedules(organization_id, is_active, start_date, end_date);

-- Tighten write policy on clinical.medication_schedules so only org_admin can
-- create/update/deactivate schedules; nurses retain SELECT via med_schedules_select.
DROP POLICY IF EXISTS med_schedules_write ON clinical.medication_schedules;
CREATE POLICY med_schedules_write ON clinical.medication_schedules FOR ALL
  USING (public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[]))
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[]));
