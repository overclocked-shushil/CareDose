-- =============================================================================
-- Migration: 202612100001_medication_time_windows_and_sms_reminders.sql
-- Adds configurable time windows to clinical.medication_schedules and
-- creates clinical.medication_sms_reminders for one-time SMS reminder tracking.
-- =============================================================================

-- 1. Add Window Start/End Time (IST) and organization timezone to medication_schedules
ALTER TABLE clinical.medication_schedules
  ADD COLUMN IF NOT EXISTS window_start_time_ist time,
  ADD COLUMN IF NOT EXISTS window_end_time_ist time,
  ADD COLUMN IF NOT EXISTS timezone text NOT NULL DEFAULT 'Asia/Kolkata';

-- Backfill existing schedules safely: preserve scheduled_time_ist as window_start_time_ist
-- and set window_end_time_ist to +60 minutes compatibility window.
UPDATE clinical.medication_schedules
SET
  window_start_time_ist = COALESCE(window_start_time_ist, scheduled_time_ist),
  window_end_time_ist = COALESCE(
    window_end_time_ist,
    (scheduled_time_ist + interval '60 minutes')::time
  )
WHERE window_start_time_ist IS NULL OR window_end_time_ist IS NULL;

ALTER TABLE clinical.medication_schedules
  ALTER COLUMN window_start_time_ist SET NOT NULL,
  ALTER COLUMN window_end_time_ist SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'chk_med_sched_window_nonzero'
      AND conrelid = 'clinical.medication_schedules'::regclass
  ) THEN
    ALTER TABLE clinical.medication_schedules
      ADD CONSTRAINT chk_med_sched_window_nonzero
      CHECK (window_end_time_ist <> window_start_time_ist);
  END IF;
END $$;

-- 2. One-time SMS reminder tracking table (non-PII; mobile stays in identity_vault)
CREATE TABLE IF NOT EXISTS clinical.medication_sms_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id uuid NOT NULL REFERENCES public.organizations(id) ON DELETE RESTRICT,
  schedule_id uuid NOT NULL REFERENCES clinical.medication_schedules(id) ON DELETE CASCADE,
  health_id text NOT NULL
    CONSTRAINT chk_med_sms_health_id CHECK (public.is_valid_caredose_health_id(health_id)),
  assigned_staff_id uuid REFERENCES public.organization_staff(id) ON DELETE SET NULL,
  recipient_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  schedule_date date NOT NULL,
  window_start_at timestamptz NOT NULL,
  window_end_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending'
    CONSTRAINT chk_med_sms_status CHECK (status IN ('pending', 'sent', 'failed', 'skipped')),
  twilio_message_sid text,
  error_message text,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_med_sms_once_per_schedule_day UNIQUE (schedule_id, schedule_date)
);

CREATE INDEX IF NOT EXISTS idx_med_sms_org_date
  ON clinical.medication_sms_reminders(organization_id, schedule_date DESC, status);

ALTER TABLE clinical.medication_sms_reminders ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.medication_sms_reminders FORCE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE clinical.medication_sms_reminders FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE clinical.medication_sms_reminders TO authenticated;
GRANT ALL ON TABLE clinical.medication_sms_reminders TO service_role;

DROP POLICY IF EXISTS med_sms_reminders_select ON clinical.medication_sms_reminders;
CREATE POLICY med_sms_reminders_select ON clinical.medication_sms_reminders FOR SELECT
  USING (
    public.is_org_member(
      organization_id,
      ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]
    )
  );
