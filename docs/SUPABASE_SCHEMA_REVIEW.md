# CareDose — Supabase Schema & Migration Review

**Date:** 2026-12-06  
**Scope:** `supabase/config.toml`, `supabase/migrations/202612060001_*.sql` – `202612060006_*.sql`, `supabase/seed.sql`  
**Reviewer Mode:** Static SQL, architecture, and security audit (no migrations modified)

---

## 1. Executive Summary

The generated Supabase migration set establishes a 5-schema PostgreSQL architecture (`public`, `vault`, `clinical`, `audit`, `ops`) with 26 tables, canonical enums aligned with `packages/shared`, immutability triggers on append-only logs, a handover state-machine trigger, and Row-Level Security (RLS) enabled on all tables.

**Overall Readiness:** **Needs Targeted Fixes Before Execution** (2 Critical, 3 High, 2 Medium, 1 Low).

---

## 2. Migration Inspection & Issue Classification

### Critical Issues

| ID | Location | Issue | Minimal Proposed Fix |
|---|---|---|---|
| **C-1** | `0001` / `0006` | **Missing schema `USAGE` and table `GRANT`s for `authenticated` / `REVOKE` for `anon`.** PostgreSQL only grants `USAGE` on `public` by default. Without explicit `GRANT USAGE ON SCHEMA clinical, audit, ops, vault TO authenticated;` and table-level `SELECT`/`INSERT`/`UPDATE` grants, Supabase/PostgREST queries will fail with `permission denied for schema`. | Add explicit `REVOKE ALL ON SCHEMA vault, clinical, audit, ops FROM anon, PUBLIC;` and `GRANT USAGE` + least-privilege table grants to `authenticated` (and `REVOKE ALL` on `SECURITY DEFINER` helpers from `PUBLIC`/`anon`, `GRANT EXECUTE` to `authenticated`). |
| **C-2** | `0006` (`audit_events_insert`) | **Audit `INSERT` policy allows actor/org spoofing.** `WITH CHECK (auth.uid() IS NOT NULL)` lets any authenticated user insert `audit.audit_events` rows with an arbitrary `actor_id` or another tenant's `organization_id`. | Restrict `INSERT` to `service_role` or a `SECURITY DEFINER` RPC `audit.record_event(...)` that derives `actor_id := auth.uid()::text` server-side, or tighten `WITH CHECK (actor_id = auth.uid()::text AND (organization_id IS NULL OR public.is_org_member(organization_id)))`. |

### High Issues

| ID | Location | Issue | Minimal Proposed Fix |
|---|---|---|---|
| **H-1** | `config.toml` | **`vault` schema exposed in PostgREST `schemas` list.** Exposing `vault` directly via `supabase/config.toml` increases PII exposure surface if client grants are misconfigured. | Remove `vault` from PostgREST `schemas` if accessed exclusively via NestJS `service_role` / RPCs, or enforce strict column/table grants + `FORCE ROW LEVEL SECURITY`. |
| **H-2** | `0003` (`identity_vault.resident_identities`) | **Plaintext PII columns in `identity_vault.resident_identities`.** `full_name`, `date_of_birth`, `emergency_contact_name`, `emergency_contact_phone` are stored as plaintext `text`/`date`. | Add envelope/column encryption (`pgsodium` AEAD or app-layer KMS `bytea` columns) for sensitive DPDP PII fields before production data ingestion. |
| **H-3** | `0003` (`identity_vault.resident_identities`) | **No Health ID check-digit generator/constraint.** `resident_id` is a random UUID and `masked_health_id` has no format or check-digit validation. | Add a check-digit format constraint (e.g., Luhn/Verhoeff code column `health_id_code text UNIQUE`) and deterministic masking view/function. |

### Medium Issues

| ID | Location | Issue | Minimal Proposed Fix |
|---|---|---|---|
| **M-1** | `0006` | **`ENABLE ROW LEVEL SECURITY` used without `FORCE ROW LEVEL SECURITY`.** Table owners bypass RLS unless `FORCE` is enabled. | Add `ALTER TABLE ... FORCE ROW LEVEL SECURITY;` on all `vault`, `clinical`, `audit`, and tenant `public` tables. |
| **M-2** | `0006` (`clinical.notifications`) | **No `INSERT` policy on `clinical.notifications`.** Only `service_role` can insert notifications; staff clients cannot. | Document `service_role`-only insertion or add an `INSERT` policy for `org_admin`/`nurse_caregiver` scoped by `organization_id`. |

### Low Issues

| ID | Location | Issue | Minimal Proposed Fix |
|---|---|---|---|
| **L-1** | `0005` (`is_org_member`) | **Suspended org blocks `org_admin` from reading `public.organizations`.** `is_org_member()` requires `o.status = 'active'`, so a suspended org's admin cannot view their org's suspended status. | Allow `orgs_select` to check membership in `organization_members` directly without requiring `o.status = 'active'` for read-only status display, while keeping `o.status = 'active'` for all `clinical`/`vault` writes. |

---

## 3. Missing Entities & Relationships Report

Comparing existing CareDose features (`apps/web`, `apps/api`, `apps/worker`, `packages/shared`) and requested domain entities against the 26 created tables:

| Entity | Status | Representation / Gap |
|---|---|---|
| **Medication schedules** | Covered | `clinical.medication_schedules` |
| **Medication administration history** | Covered | `clinical.medication_administration_events` (append-only) |
| **Medication refusal records** | Partial | Stored as `status = 'refused'` + `notes` in `medication_administration_events`; no separate follow-up/escalation sub-record |
| **Handover reviews / acknowledgements / AI metadata** | Covered | `clinical.handover_drafts` + `clinical.handover_entries` (`ai_meta` JSONB) + `clinical.handover_versions` (append-only) |
| **Staff organization assignments** | Covered | `public.organization_members` + `clinical.staff_shifts` |
| **Consent history** | Partial | `identity_vault.family_consents` holds current state (`granted_at`, `revoked_at`); lacks an append-only `identity_vault.consent_events` history table for re-grants |
| **Medication catalog** | Missing | Needed: `clinical.medication_catalog` (non-prescribing reference items) |
| **Medication records** | Missing | Needed: `clinical.resident_medications` (authorized resident medication records linking catalog to `medication_schedules`) |
| **Resident care notes** | Missing | Needed: `clinical.resident_care_notes` (standalone shift care notes independent of handover drafts) |
| **Staff profiles** | Missing | Needed: `public.staff_profiles` (role title, registration/badge ref, shift preferences separate from `user_profiles`) |
| **Shift attendance** | Missing | Needed: `clinical.shift_attendance` (check-in/out timestamps per `clinical.staff_shifts`) |
| **Inventory batches & stock movements** | Missing | Needed: `clinical.inventory_batches` (lot/expiry) and `clinical.inventory_stock_movements` (append-only stock ledger) |
| **Suppliers & purchase orders** | Missing | Needed: `clinical.suppliers`, `clinical.purchase_orders`, `clinical.purchase_order_items` |
| **Notification delivery logs & escalation history** | Missing | Needed: `clinical.notification_delivery_logs` (SMS/Voice/In-App webhook status) & `clinical.notification_escalations` |
| **Privacy requests (DPDP Act)** | Missing | Needed: `identity_vault.privacy_requests` (access, correction, erasure, grievance workflow) |

---

## 4. Supabase Compatibility & Execution Report

- **Supabase CLI:** Installed (`2.109.1`).
- **Migration Filenames & Ordering:** Sequential `202612060001` – `202612060006` (valid Supabase CLI format).
- **Seed Compatibility:** `supabase/seed.sql` is idempotent (`ON CONFLICT DO NOTHING`) and does not depend on pre-existing `auth.users` rows.
- **Local Execution Blocker:** Docker Desktop daemon is not running (`npipe:////./pipe/dockerDesktopLinuxEngine` unavailable, `docker info` exit code `1`). Therefore `supabase start` / `supabase db reset` could not be executed in this turn.

### Manual Verification Commands (Once Docker Desktop is Running)

```powershell
# 1. Start local Supabase stack
supabase start

# 2. Apply all 6 migrations + seed.sql cleanly
supabase db reset

# 3. Verify tables, triggers, and RLS status
supabase db psql -c "\dt public.*,identity_vault.*,clinical.*,audit.*,ops.*"
supabase db psql -c "SELECT schemaname, tablename, rowsecurity FROM pg_tables WHERE schemaname IN ('public','vault','clinical','audit','ops') ORDER BY 1,2;"
```
