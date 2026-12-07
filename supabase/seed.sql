-- =============================================================================
-- CareDose Seed Data (Idempotent, Non-PII Development Defaults)
-- =============================================================================

-- 1. Role Permissions Matrix
INSERT INTO public.role_permissions (role, permission, description) VALUES
  ('super_admin', 'platform.orgs.manage', 'Create, suspend, and manage tenant organizations'),
  ('super_admin', 'platform.config.manage', 'Manage global platform configuration'),
  ('super_admin', 'platform.monitoring.read', 'Read non-PII service and SLM telemetry'),
  ('super_admin', 'platform.audit.read', 'Read platform-wide append-only audit events'),
  ('org_admin', 'org.settings.manage', 'Manage organization settings and shift windows'),
  ('org_admin', 'org.staff.manage', 'Manage facility staff and shift assignments'),
  ('org_admin', 'org.inventory.manage', 'Manage facility medication inventory'),
  ('org_admin', 'org.audit.read', 'Read organization-scoped audit events'),
  ('nurse_caregiver', 'clinical.mar.record', 'Record append-only medication administration events'),
  ('nurse_caregiver', 'clinical.handover.manage', 'Generate, review, edit, and acknowledge shift handovers'),
  ('patient_family', 'family.schedule.read', 'Read-only access to consented resident medication schedules'),
  ('patient_family', 'family.history.read', 'Read-only access to consented resident MAR history'),
  ('patient_family', 'family.updates.read', 'Read-only access to consented care updates and published handovers')
ON CONFLICT (role, permission) DO NOTHING;

-- 2. Global Platform Config
INSERT INTO public.platform_config (
  id, version, environment, slm_enabled, maintenance_mode,
  general_settings, notification_settings, reminder_settings, security_settings
) VALUES (
  'global',
  'v1.0.0',
  'development',
  true,
  false,
  '{"platformDisplayName":"CareDose","defaultLanguage":"en","defaultTimezone":"Asia/Kolkata","dateFormat":"DD/MM/YYYY","timeFormat":"24h"}'::jsonb,
  '{"smsEnabled":true,"voiceEnabled":false,"inAppEnabled":true,"escalationEnabled":true}'::jsonb,
  '{"reminderProcessingEnabled":true,"escalationWorkflowEnabled":true,"maxRetries":3,"preferredChannel":"In-App + SMS"}'::jsonb,
  '{"sessionTimeoutMinutes":30,"mfaRequiredForAdmins":true,"lockoutThreshold":5,"passwordMinLength":12}'::jsonb
)
ON CONFLICT (id) DO NOTHING;

-- 3. Sample Organizations (matching seeded IDs in apps/api/src/handover/handover.repository.ts)
INSERT INTO public.organizations (id, slug, name, region, plan, status) VALUES
  ('11111111-1111-4111-8111-111111111101', 'org-ananda-blr', 'Organization Name 1', 'Bengaluru', 'Standard', 'active'),
  ('11111111-1111-4111-8111-111111111102', 'org-seva-mys', 'Organization Name 2', 'Mysuru', 'NGO', 'active')
ON CONFLICT (slug) DO NOTHING;

INSERT INTO public.organization_settings (organization_id, slm_enabled, family_visible_updates, shift_start_hours_ist)
SELECT id, true, false, ARRAY[7, 14, 21]
FROM public.organizations
WHERE slug IN ('org-ananda-blr', 'org-seva-mys')
ON CONFLICT (organization_id) DO NOTHING;

-- 4. Initial Ops Service Snapshots (Non-PII)
INSERT INTO ops.service_health_snapshots (service_name, description, category, status, detail_summary) VALUES
  ('API Service', 'Backend API health', 'Core Infrastructure', 'Operational', 'Health endpoint nominal'),
  ('PostgreSQL', 'Database connectivity', 'Core Infrastructure', 'Operational', 'Supabase PostgreSQL schema initialized'),
  ('Redis', 'Queue/cache connectivity', 'Core Infrastructure', 'Unknown', 'Awaiting runtime check'),
  ('Reminder Worker', 'Background job processing', 'Background Jobs', 'Unknown', 'Awaiting runtime check'),
  ('SMS Provider', 'SMS integration status', 'Messaging Providers', 'Unknown', 'Provider credentials managed server-side'),
  ('Voice Provider', 'Voice integration status', 'Messaging Providers', 'Unavailable', 'Disabled in development defaults')
ON CONFLICT (service_name) DO NOTHING;
