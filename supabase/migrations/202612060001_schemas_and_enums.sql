-- =============================================================================
-- CareDose Migration 0001: Extensions, Schemas, and Canonical Enums
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Logical schema separation:
--   public         : Platform & tenant organization management
--   identity_vault : DPDP Act Identity Vault (restricted PII, separated from clinical; avoids Supabase internal vault schema)
--   clinical       : De-identified medication schedules, MAR, handovers, shifts, inventory
--   audit          : Append-only immutable security & compliance audit trail
--   ops            : Non-PII platform monitoring & SLM gateway telemetry
CREATE SCHEMA IF NOT EXISTS identity_vault;
CREATE SCHEMA IF NOT EXISTS clinical;
CREATE SCHEMA IF NOT EXISTS audit;
CREATE SCHEMA IF NOT EXISTS ops;

-- Canonical CareDose User Roles (matches packages/shared/src/roles.ts)
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM (
    'super_admin',
    'org_admin',
    'nurse_caregiver',
    'patient_family'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Organization lifecycle status
DO $$ BEGIN
  CREATE TYPE public.org_status AS ENUM (
    'pending',
    'active',
    'suspended',
    'deactivated'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Canonical 8-status medication vocabulary (matches packages/shared/src/medication-status.ts)
DO $$ BEGIN
  CREATE TYPE clinical.medication_status AS ENUM (
    'upcoming',
    'due',
    'overdue',
    'administered',
    'delayed',
    'refused',
    'not_given',
    'missed'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Handover workflow states (matches packages/shared/src/handover.ts)
DO $$ BEGIN
  CREATE TYPE clinical.handover_status AS ENUM (
    'draft',
    'reviewed',
    'acknowledged',
    'superseded'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Shift windows in Asia/Kolkata IST (matches packages/shared/src/handover.ts)
DO $$ BEGIN
  CREATE TYPE clinical.shift_window AS ENUM (
    'morning_afternoon',
    'afternoon_night',
    'night_morning'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Inventory alert state
DO $$ BEGIN
  CREATE TYPE clinical.inventory_alert_state AS ENUM (
    'OK',
    'Low',
    'Reorder'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Audit outcomes
DO $$ BEGIN
  CREATE TYPE audit.audit_outcome AS ENUM (
    'Success',
    'Failure',
    'Denied'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- Ops service health states
DO $$ BEGIN
  CREATE TYPE ops.service_status AS ENUM (
    'Operational',
    'Degraded',
    'Unavailable',
    'Unknown'
  );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
