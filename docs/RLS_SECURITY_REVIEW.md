# CareDose — RLS & Database Security Review

**Date:** 2026-12-06  
**Scope:** `supabase/migrations/202612060005_functions_and_triggers.sql` & `202612060006_rls_policies.sql`

---

## 1. Security Helper & Recursion Audit

| Function | `SECURITY DEFINER` | Fixed `search_path` | Recursion Risk | Notes |
|---|---|---|---|---|
| `public.is_platform_admin()` | Yes | `public, pg_temp` | None | Queries `public.platform_admins` directly by `auth.uid()` |
| `public.is_org_member(uuid, user_role[])` | Yes | `public, pg_temp` | None | Queries `organization_members` + `organizations` (`status = 'active'`) |
| `identity_vault.has_family_consent(uuid, uuid)` | Yes | `identity_vault, public, pg_temp` | None | Queries `identity_vault.family_consents` (`consent_status = 'active'`) |

**Hardening Required:** Add `REVOKE ALL ON FUNCTION ... FROM PUBLIC, anon; GRANT EXECUTE ON FUNCTION ... TO authenticated;` so unauthenticated roles cannot invoke helper functions.

---

## 2. Table-Wise RLS Coverage Report

| Schema.Table | RLS Enabled | `SELECT` | `INSERT` | `UPDATE` | `DELETE` | Isolation & Role Notes |
|---|---|---|---|---|---|---|
| `public.organizations` | Yes | `super_admin` or active org member | `super_admin` | `super_admin` | `super_admin` | Suspended org admins blocked from `SELECT` (see L-1) |
| `public.organization_settings` | Yes | `super_admin` or org member | `super_admin` / `org_admin` | `super_admin` / `org_admin` | `super_admin` / `org_admin` | Tenant-isolated |
| `public.user_profiles` | Yes | Self or `super_admin` | `service_role` | Self only | None | `auth.users.id` linked |
| `public.platform_admins` | Yes | Self or `super_admin` | `service_role` | `service_role` | `service_role` | Read-only to authenticated |
| `public.platform_config` | Yes | `super_admin` | `super_admin` | `super_admin` | `super_admin` | No raw secrets stored |
| `public.role_permissions` | Yes | Any authenticated | `service_role` | `service_role` | `service_role` | Static RBAC matrix |
| `public.organization_members` | Yes | Self, `super_admin`, org staff | `super_admin` / `org_admin` | `super_admin` / `org_admin` | `super_admin` / `org_admin` | Tenant-isolated |
| `public.organization_invitations` | Yes | `super_admin` / `org_admin` | `super_admin` / `org_admin` | `super_admin` / `org_admin` | `super_admin` / `org_admin` | Stores `token_hash` only |
| `public.organization_subscriptions` | Yes | `super_admin` / `org_admin` | `super_admin` | `super_admin` | `super_admin` | Tenant-isolated |
| `identity_vault.resident_identities` | Yes | Org staff or consented family | Org staff | Org staff | Org staff | **`super_admin` excluded** |
| `identity_vault.family_consents` | Yes | Family self or org staff | `org_admin` | `org_admin` | `org_admin` | **`super_admin` excluded** |
| `clinical.medication_schedules` | Yes | Org staff or consented family | Org staff | Org staff | Org staff | **`super_admin` excluded** |
| `clinical.medication_administration_events` | Yes | Org staff or consented family | Org staff | **Blocked (Trigger)** | **Blocked (Trigger)** | Append-only MAR |
| `clinical.vital_logs` | Yes | Org staff or consented family | Org staff | None | None | **`super_admin` excluded** |
| `clinical.staff_shifts` | Yes | Org staff | `org_admin` | `org_admin` | `org_admin` | Tenant-isolated |
| `clinical.inventory_items` | Yes | Org staff | Org staff | Org staff | Org staff | `alert_state` trigger-computed |
| `clinical.care_updates` | Yes | Org staff or consented family / org family | Org staff | None | None | Read-only to family |
| `clinical.notifications` | Yes | Recipient or `org_admin` | `service_role` | Recipient only | None | Scoped to recipient |
| `clinical.operational_alerts` | Yes | Org staff | Org staff | Org staff | Org staff | Tenant-isolated |
| `clinical.handover_drafts` | Yes | Org staff; family only if `family_visible_updates` + `published_to_family` | Org staff | Org staff | Org staff | State-machine trigger enforced |
| `clinical.handover_entries` | Yes | Org staff; family only if consented + published + `family_visible_text` | Org staff | Org staff | Org staff | **`super_admin` excluded** |
| `clinical.handover_versions` | Yes | Org staff | Org staff | **Blocked (Trigger)** | **Blocked (Trigger)** | Append-only snapshots |
| `audit.audit_events` | Yes | `super_admin` or `org_admin` (own org) | Authenticated (**Needs Fix C-2**) | **Blocked (Trigger)** | **Blocked (Trigger)** | Append-only audit log |
| `ops.service_health_snapshots` | Yes | `super_admin` | `service_role` | `service_role` | `service_role` | Non-PII only |
| `ops.job_queue_snapshots` | Yes | `super_admin` | `service_role` | `service_role` | `service_role` | Non-PII only |
| `ops.slm_gateway_metrics` | Yes | `super_admin` | `service_role` | `service_role` | `service_role` | Non-PII only |

---

## 3. Critical Security Verification Checklist

1. **Append-Only MAR, Audit, & Handover Versions:** Enforced at the database trigger layer via `public.prevent_mutation()` (`BEFORE UPDATE OR DELETE`), independent of application code.
2. **Identity Vault & Super Admin Separation:** `super_admin` has **zero** `SELECT` policies on `identity_vault.*` or `clinical.*` resident tables, matching `HandoverService` (`ForbiddenException` for `super_admin`).
3. **Family Read-Only & Consent Scoping:** `patient_family` has no `INSERT`/`UPDATE`/`DELETE` policies on clinical records (only `UPDATE` on their own `notifications` to mark read) and is gated by `identity_vault.has_family_consent(organization_id, resident_id)`.
4. **Remaining Gaps Before Production:** Apply **C-1** (schema/table `GRANT`s + `REVOKE` from `anon`), **C-2** (tighten `audit.audit_events` `INSERT`), **M-1** (`FORCE ROW LEVEL SECURITY`), and **H-2** (DPDP PII encryption in `identity_vault.resident_identities`).
