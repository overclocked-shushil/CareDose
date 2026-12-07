-- =============================================================================
-- CareDose Migration 0005: Functions, Triggers, and Auth/RLS Helpers
-- =============================================================================

-- 1. Generic updated_at timestamp trigger
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 2. Strict Append-Only Immutability Guard (blocks UPDATE and DELETE)
CREATE OR REPLACE FUNCTION public.prevent_mutation()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Table %.% is append-only; % operations are prohibited',
    TG_TABLE_SCHEMA, TG_TABLE_NAME, TG_OP;
END;
$$;

-- 3. Handover Status State Machine Guard (mirrors packages/shared/src/handover.ts)
CREATE OR REPLACE FUNCTION clinical.enforce_handover_status_transition()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF OLD.status = NEW.status THEN
    RETURN NEW;
  END IF;

  IF OLD.status = 'draft' AND NEW.status IN ('reviewed', 'superseded') THEN
    RETURN NEW;
  ELSIF OLD.status = 'reviewed' AND NEW.status IN ('acknowledged', 'superseded') THEN
    RETURN NEW;
  ELSIF OLD.status = 'acknowledged' AND NEW.status = 'superseded' THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Illegal handover status transition from % to %', OLD.status, NEW.status;
END;
$$;

-- 4. Inventory Alert State Auto-Computation
CREATE OR REPLACE FUNCTION clinical.compute_inventory_alert_state()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.current_stock < NEW.reorder_threshold THEN
    NEW.alert_state := 'Reorder';
  ELSIF NEW.current_stock <= NEW.reorder_threshold + 10 THEN
    NEW.alert_state := 'Low';
  ELSE
    NEW.alert_state := 'OK';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- 5. Attach updated_at triggers
DROP TRIGGER IF EXISTS trg_orgs_updated ON public.organizations;
CREATE TRIGGER trg_orgs_updated
  BEFORE UPDATE ON public.organizations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_org_settings_updated ON public.organization_settings;
CREATE TRIGGER trg_org_settings_updated
  BEFORE UPDATE ON public.organization_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_user_profiles_updated ON public.user_profiles;
CREATE TRIGGER trg_user_profiles_updated
  BEFORE UPDATE ON public.user_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_org_members_updated ON public.organization_members;
CREATE TRIGGER trg_org_members_updated
  BEFORE UPDATE ON public.organization_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_org_subs_updated ON public.organization_subscriptions;
CREATE TRIGGER trg_org_subs_updated
  BEFORE UPDATE ON public.organization_subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_vault_residents_updated ON identity_vault.resident_identities;
CREATE TRIGGER trg_vault_residents_updated
  BEFORE UPDATE ON identity_vault.resident_identities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_med_schedules_updated ON clinical.medication_schedules;
CREATE TRIGGER trg_med_schedules_updated
  BEFORE UPDATE ON clinical.medication_schedules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_staff_shifts_updated ON clinical.staff_shifts;
CREATE TRIGGER trg_staff_shifts_updated
  BEFORE UPDATE ON clinical.staff_shifts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_handover_drafts_updated ON clinical.handover_drafts;
CREATE TRIGGER trg_handover_drafts_updated
  BEFORE UPDATE ON clinical.handover_drafts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 6. Attach Domain Integrity & Immutability Triggers
DROP TRIGGER IF EXISTS trg_mar_immutable ON clinical.medication_administration_events;
CREATE TRIGGER trg_mar_immutable
  BEFORE UPDATE OR DELETE ON clinical.medication_administration_events
  FOR EACH ROW EXECUTE FUNCTION public.prevent_mutation();

DROP TRIGGER IF EXISTS trg_handover_versions_immutable ON clinical.handover_versions;
CREATE TRIGGER trg_handover_versions_immutable
  BEFORE UPDATE OR DELETE ON clinical.handover_versions
  FOR EACH ROW EXECUTE FUNCTION public.prevent_mutation();

DROP TRIGGER IF EXISTS trg_audit_events_immutable ON audit.audit_events;
CREATE TRIGGER trg_audit_events_immutable
  BEFORE UPDATE OR DELETE ON audit.audit_events
  FOR EACH ROW EXECUTE FUNCTION public.prevent_mutation();

DROP TRIGGER IF EXISTS trg_handover_status_transition ON clinical.handover_drafts;
CREATE TRIGGER trg_handover_status_transition
  BEFORE UPDATE OF status ON clinical.handover_drafts
  FOR EACH ROW EXECUTE FUNCTION clinical.enforce_handover_status_transition();

DROP TRIGGER IF EXISTS trg_inventory_alert_state ON clinical.inventory_items;
CREATE TRIGGER trg_inventory_alert_state
  BEFORE INSERT OR UPDATE OF current_stock, reorder_threshold ON clinical.inventory_items
  FOR EACH ROW EXECUTE FUNCTION clinical.compute_inventory_alert_state();

-- 7. SECURITY DEFINER Auth & Tenant Isolation Helpers for RLS
CREATE OR REPLACE FUNCTION public.is_platform_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.platform_admins pa
    WHERE pa.user_id = auth.uid()
      AND pa.is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.is_org_member(p_org_id uuid, p_roles public.user_role[] DEFAULT NULL)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.organization_members om
    JOIN public.organizations o ON o.id = om.organization_id
    WHERE om.organization_id = p_org_id
      AND om.user_id = auth.uid()
      AND om.status = 'active'
      AND o.status = 'active'
      AND (p_roles IS NULL OR om.role = ANY(p_roles))
  );
$$;

CREATE OR REPLACE FUNCTION identity_vault.has_family_consent(p_org_id uuid, p_health_id text)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = identity_vault, public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM identity_vault.family_consents fc
    WHERE fc.organization_id = p_org_id
      AND fc.health_id = p_health_id
      AND fc.family_user_id = auth.uid()
      AND fc.consent_status = 'active'
  );
$$;

REVOKE ALL ON FUNCTION public.is_platform_admin() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_platform_admin() TO authenticated, service_role;

REVOKE ALL ON FUNCTION public.is_org_member(uuid, public.user_role[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_org_member(uuid, public.user_role[]) TO authenticated, service_role;

REVOKE ALL ON FUNCTION identity_vault.has_family_consent(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION identity_vault.has_family_consent(uuid, text) TO authenticated, service_role;
