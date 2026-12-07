-- =============================================================================
-- CareDose Migration 0004: Audit & Platform Ops Telemetry Tables
-- =============================================================================

-- -----------------------------------------------------------------------------
-- AUDIT SCHEMA (Append-Only Immutable Security & Compliance Log)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS audit.audit_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type text NOT NULL,
  category text NOT NULL DEFAULT 'Administrative Events'
    CONSTRAINT chk_audit_category CHECK (category IN (
      'Authentication Events',
      'Organization Events',
      'Administrative Events',
      'Security Events',
      'System Events'
    )),
  actor_id text NOT NULL,
  actor_role text NOT NULL,
  organization_id uuid REFERENCES public.organizations(id) ON DELETE SET NULL,
  resource_type text NOT NULL DEFAULT 'Resource',
  resource_id text NOT NULL,
  outcome audit.audit_outcome NOT NULL DEFAULT 'Success',
  correlation_id text,
  ip_masked text,
  source_hash text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_org_created ON audit.audit_events(organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_category_outcome ON audit.audit_events(category, outcome, created_at DESC);

-- -----------------------------------------------------------------------------
-- OPS SCHEMA (Non-PII Platform Monitoring & SLM Telemetry)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS ops.service_health_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service_name text NOT NULL UNIQUE,
  description text NOT NULL,
  category text NOT NULL,
  status ops.service_status NOT NULL DEFAULT 'Unknown',
  last_checked_at timestamptz NOT NULL DEFAULT now(),
  last_successful_check_at timestamptz,
  detail_summary text
);

CREATE TABLE IF NOT EXISTS ops.job_queue_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  queue_name text NOT NULL UNIQUE,
  waiting_count integer NOT NULL DEFAULT 0,
  active_count integer NOT NULL DEFAULT 0,
  completed_count integer NOT NULL DEFAULT 0,
  failed_count integer NOT NULL DEFAULT 0,
  retry_count integer NOT NULL DEFAULT 0,
  dead_letter_count integer NOT NULL DEFAULT 0,
  captured_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ops.slm_gateway_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  circuit_state text NOT NULL DEFAULT 'closed'
    CONSTRAINT chk_circuit_state CHECK (circuit_state IN ('closed', 'open', 'half_open')),
  request_count integer NOT NULL DEFAULT 0,
  fallback_count integer NOT NULL DEFAULT 0,
  p50_latency_ms integer NOT NULL DEFAULT 0,
  p95_latency_ms integer NOT NULL DEFAULT 0,
  captured_at timestamptz NOT NULL DEFAULT now()
);
