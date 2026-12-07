-- =============================================================================
-- CareDose Migration 0006: Row-Level Security (RLS) Policies
-- =============================================================================

-- Enable & Force RLS across all tenant and sensitive tables
ALTER TABLE public.organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.organization_subscriptions ENABLE ROW LEVEL SECURITY;

ALTER TABLE identity_vault.resident_identities ENABLE ROW LEVEL SECURITY;
ALTER TABLE identity_vault.family_consents ENABLE ROW LEVEL SECURITY;

ALTER TABLE clinical.medication_schedules ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.medication_administration_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.vital_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.staff_shifts ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.inventory_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.care_updates ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.operational_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.handover_drafts ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.handover_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinical.handover_versions ENABLE ROW LEVEL SECURITY;

ALTER TABLE audit.audit_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE ops.service_health_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE ops.job_queue_snapshots ENABLE ROW LEVEL SECURITY;
ALTER TABLE ops.slm_gateway_metrics ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.organizations FORCE ROW LEVEL SECURITY;
ALTER TABLE public.organization_settings FORCE ROW LEVEL SECURITY;
ALTER TABLE public.user_profiles FORCE ROW LEVEL SECURITY;
ALTER TABLE public.platform_admins FORCE ROW LEVEL SECURITY;
ALTER TABLE public.platform_config FORCE ROW LEVEL SECURITY;
ALTER TABLE public.organization_members FORCE ROW LEVEL SECURITY;
ALTER TABLE public.organization_invitations FORCE ROW LEVEL SECURITY;
ALTER TABLE public.organization_subscriptions FORCE ROW LEVEL SECURITY;

ALTER TABLE identity_vault.resident_identities FORCE ROW LEVEL SECURITY;
ALTER TABLE identity_vault.family_consents FORCE ROW LEVEL SECURITY;

ALTER TABLE clinical.medication_schedules FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical.medication_administration_events FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical.vital_logs FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical.staff_shifts FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical.inventory_items FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical.care_updates FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical.notifications FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical.operational_alerts FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical.handover_drafts FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical.handover_entries FORCE ROW LEVEL SECURITY;
ALTER TABLE clinical.handover_versions FORCE ROW LEVEL SECURITY;

ALTER TABLE audit.audit_events FORCE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- PUBLIC SCHEMA POLICIES
-- -----------------------------------------------------------------------------

-- Organizations: super_admin sees all; active members see their own org
CREATE POLICY orgs_select ON public.organizations FOR SELECT
  USING (public.is_platform_admin() OR public.is_org_member(id));
CREATE POLICY orgs_super_admin_write ON public.organizations FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- Organization settings: super_admin & org members can read; org_admin & super_admin can update
CREATE POLICY org_settings_select ON public.organization_settings FOR SELECT
  USING (public.is_platform_admin() OR public.is_org_member(organization_id));
CREATE POLICY org_settings_write ON public.organization_settings FOR ALL
  USING (
    public.is_platform_admin()
    OR public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[])
  )
  WITH CHECK (
    public.is_platform_admin()
    OR public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[])
  );

-- User profiles: self or platform admin
CREATE POLICY user_profiles_self ON public.user_profiles FOR SELECT
  USING (id = auth.uid() OR public.is_platform_admin());
CREATE POLICY user_profiles_update_self ON public.user_profiles FOR UPDATE
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- Platform admins & config & role_permissions
CREATE POLICY platform_admins_select ON public.platform_admins FOR SELECT
  USING (user_id = auth.uid() OR public.is_platform_admin());
CREATE POLICY platform_config_select ON public.platform_config FOR SELECT
  USING (public.is_platform_admin());
CREATE POLICY platform_config_write ON public.platform_config FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());
CREATE POLICY role_permissions_select ON public.role_permissions FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Organization members, invitations, subscriptions
CREATE POLICY org_members_select ON public.organization_members FOR SELECT
  USING (
    user_id = auth.uid()
    OR public.is_platform_admin()
    OR public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
  );
CREATE POLICY org_members_manage ON public.organization_members FOR ALL
  USING (
    public.is_platform_admin()
    OR public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[])
  )
  WITH CHECK (
    public.is_platform_admin()
    OR public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[])
  );

CREATE POLICY org_invites_manage ON public.organization_invitations FOR ALL
  USING (
    public.is_platform_admin()
    OR public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[])
  )
  WITH CHECK (
    public.is_platform_admin()
    OR public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[])
  );

CREATE POLICY org_subs_select ON public.organization_subscriptions FOR SELECT
  USING (
    public.is_platform_admin()
    OR public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[])
  );
CREATE POLICY org_subs_manage ON public.organization_subscriptions FOR ALL
  USING (public.is_platform_admin())
  WITH CHECK (public.is_platform_admin());

-- -----------------------------------------------------------------------------
-- IDENTITY_VAULT SCHEMA POLICIES (DPDP Identity Vault — super_admin, anon, PUBLIC excluded)
-- -----------------------------------------------------------------------------
REVOKE ALL ON SCHEMA identity_vault FROM anon, PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA identity_vault FROM anon, PUBLIC;
GRANT USAGE ON SCHEMA identity_vault TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA identity_vault TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA identity_vault TO service_role;

CREATE POLICY vault_residents_staff ON identity_vault.resident_identities FOR SELECT
  USING (
    public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
    OR identity_vault.has_family_consent(organization_id, health_id)
  );
CREATE POLICY vault_residents_write ON identity_vault.resident_identities FOR ALL
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]))
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

CREATE POLICY vault_consents_select ON identity_vault.family_consents FOR SELECT
  USING (
    family_user_id = auth.uid()
    OR public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
  );
CREATE POLICY vault_consents_manage ON identity_vault.family_consents FOR ALL
  USING (public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[]))
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[]));

-- -----------------------------------------------------------------------------
-- CLINICAL SCHEMA POLICIES (super_admin excluded from resident clinical records)
-- -----------------------------------------------------------------------------
REVOKE ALL ON SCHEMA clinical FROM anon, PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA clinical FROM anon, PUBLIC;
GRANT USAGE ON SCHEMA clinical TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON
  clinical.medication_schedules,
  clinical.vital_logs,
  clinical.staff_shifts,
  clinical.inventory_items,
  clinical.care_updates,
  clinical.notifications,
  clinical.operational_alerts,
  clinical.handover_drafts,
  clinical.handover_entries
TO authenticated;
GRANT SELECT, INSERT ON
  clinical.medication_administration_events,
  clinical.handover_versions
TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA clinical TO service_role;

-- Medication Schedules
CREATE POLICY med_schedules_select ON clinical.medication_schedules FOR SELECT
  USING (
    public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
    OR identity_vault.has_family_consent(organization_id, health_id)
  );
CREATE POLICY med_schedules_write ON clinical.medication_schedules FOR ALL
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]))
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

-- Append-Only Medication Administration Events (SELECT + INSERT only)
CREATE POLICY mar_events_select ON clinical.medication_administration_events FOR SELECT
  USING (
    public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
    OR identity_vault.has_family_consent(organization_id, health_id)
  );
CREATE POLICY mar_events_insert ON clinical.medication_administration_events FOR INSERT
  WITH CHECK (
    public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
  );

-- Vital Logs
CREATE POLICY vital_logs_select ON clinical.vital_logs FOR SELECT
  USING (
    public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
    OR identity_vault.has_family_consent(organization_id, health_id)
  );
CREATE POLICY vital_logs_insert ON clinical.vital_logs FOR INSERT
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

-- Staff Shifts & Inventory (Org Staff only)
CREATE POLICY staff_shifts_select ON clinical.staff_shifts FOR SELECT
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));
CREATE POLICY staff_shifts_write ON clinical.staff_shifts FOR ALL
  USING (public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[]))
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[]));

CREATE POLICY inventory_select ON clinical.inventory_items FOR SELECT
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));
CREATE POLICY inventory_write ON clinical.inventory_items FOR ALL
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]))
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

-- Care Updates
CREATE POLICY care_updates_select ON clinical.care_updates FOR SELECT
  USING (
    public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
    OR (health_id IS NOT NULL AND identity_vault.has_family_consent(organization_id, health_id))
    OR (health_id IS NULL AND public.is_org_member(organization_id, ARRAY['patient_family']::public.user_role[]))
  );
CREATE POLICY care_updates_write ON clinical.care_updates FOR INSERT
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

-- Notifications (recipient or org_admin; recipient can mark own read)
CREATE POLICY notifications_select ON clinical.notifications FOR SELECT
  USING (
    recipient_user_id = auth.uid()
    OR public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[])
  );
CREATE POLICY notifications_update_own ON clinical.notifications FOR UPDATE
  USING (recipient_user_id = auth.uid())
  WITH CHECK (recipient_user_id = auth.uid());

-- Operational Alerts
CREATE POLICY op_alerts_select ON clinical.operational_alerts FOR SELECT
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));
CREATE POLICY op_alerts_write ON clinical.operational_alerts FOR ALL
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]))
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

-- Handover Drafts, Entries, and Versions
CREATE POLICY handover_drafts_select ON clinical.handover_drafts FOR SELECT
  USING (
    public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
    OR (
      published_to_family = true
      AND status IN ('reviewed', 'acknowledged')
      AND public.is_org_member(organization_id, ARRAY['patient_family']::public.user_role[])
      AND EXISTS (
        SELECT 1 FROM public.organization_settings os
        WHERE os.organization_id = clinical.handover_drafts.organization_id
          AND os.family_visible_updates = true
      )
    )
  );
CREATE POLICY handover_drafts_write ON clinical.handover_drafts FOR ALL
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]))
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

CREATE POLICY handover_entries_select ON clinical.handover_entries FOR SELECT
  USING (
    public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[])
    OR (
      family_visible_text IS NOT NULL
      AND identity_vault.has_family_consent(organization_id, health_id)
      AND EXISTS (
        SELECT 1
        FROM clinical.handover_drafts hd
        JOIN public.organization_settings os ON os.organization_id = hd.organization_id
        WHERE hd.id = clinical.handover_entries.draft_id
          AND hd.published_to_family = true
          AND hd.status IN ('reviewed', 'acknowledged')
          AND os.family_visible_updates = true
      )
    )
  );
CREATE POLICY handover_entries_write ON clinical.handover_entries FOR ALL
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]))
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

CREATE POLICY handover_versions_select ON clinical.handover_versions FOR SELECT
  USING (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));
CREATE POLICY handover_versions_insert ON clinical.handover_versions FOR INSERT
  WITH CHECK (public.is_org_member(organization_id, ARRAY['org_admin', 'nurse_caregiver']::public.user_role[]));

-- -----------------------------------------------------------------------------
-- AUDIT & OPS SCHEMA POLICIES
-- -----------------------------------------------------------------------------
REVOKE ALL ON SCHEMA audit, ops FROM anon, PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA audit, ops FROM anon, PUBLIC;
GRANT USAGE ON SCHEMA audit, ops TO authenticated, service_role;
GRANT SELECT, INSERT ON audit.audit_events TO authenticated;
GRANT SELECT ON ops.service_health_snapshots, ops.job_queue_snapshots, ops.slm_gateway_metrics TO authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA audit TO service_role;
GRANT ALL ON ALL TABLES IN SCHEMA ops TO service_role;

CREATE POLICY audit_events_select ON audit.audit_events FOR SELECT
  USING (
    public.is_platform_admin()
    OR (
      organization_id IS NOT NULL
      AND public.is_org_member(organization_id, ARRAY['org_admin']::public.user_role[])
    )
  );
CREATE POLICY audit_events_insert ON audit.audit_events FOR INSERT
  WITH CHECK (
    actor_id = auth.uid()::text
    AND (organization_id IS NULL OR public.is_org_member(organization_id))
  );

CREATE POLICY ops_service_health_select ON ops.service_health_snapshots FOR SELECT
  USING (public.is_platform_admin());
CREATE POLICY ops_job_queue_select ON ops.job_queue_snapshots FOR SELECT
  USING (public.is_platform_admin());
CREATE POLICY ops_slm_metrics_select ON ops.slm_gateway_metrics FOR SELECT
  USING (public.is_platform_admin());
