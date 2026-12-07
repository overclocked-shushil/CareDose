# CareDose — Supabase Cloud Partial-Migration Recovery Plan

## 1. Incident Summary
Executing `202612060001_schemas_and_enums.sql` manually in Supabase Cloud failed with:

```text
ERROR: 42501: permission denied for schema vault
```

**Root Cause:** Supabase Cloud projects ship with a built-in internal `vault` schema owned by `supabase_admin` (used by Supabase Vault / `pgsodium` secrets). CareDose's custom DPDP Identity Vault schema has been renamed to `identity_vault` across `supabase/migrations/` and removed from Data API exposure in `supabase/config.toml`.

---

## 2. Safe Cloud Continuation Plan (Do NOT Drop Any Existing Schema)

Because migration `0001` was partially or manually executed in Supabase Cloud:

1. **Do NOT drop `vault`** — `vault` belongs to `supabase_admin`.
2. **Do NOT blindly rerun `0006`** if it was ever partially applied — PostgreSQL 15 does not support `CREATE POLICY IF NOT EXISTS`.
3. **Verify what already exists in Cloud** before running anything else:

```sql
-- Step 1: Inspect existing schemas and enums created by 0001
SELECT nspname, pg_get_userbyid(nspowner) AS owner
FROM pg_namespace
WHERE nspname IN ('public', 'vault', 'identity_vault', 'clinical', 'audit', 'ops')
ORDER BY nspname;

SELECT n.nspname AS schema, t.typname AS enum_name
FROM pg_type t
JOIN pg_namespace n ON n.oid = t.typnamespace
WHERE t.typtype = 'e'
  AND n.nspname IN ('public', 'clinical', 'audit', 'ops')
ORDER BY 1, 2;

-- Step 2: Inspect whether any tables from 0002-0004 already exist
SELECT schemaname, tablename
FROM pg_tables
WHERE schemaname IN ('public', 'identity_vault', 'clinical', 'audit', 'ops')
ORDER BY 1, 2;
```

4. **Create `identity_vault` and complete `0001` safely** (all statements in `0001` are idempotent):

```sql
CREATE SCHEMA IF NOT EXISTS identity_vault;
CREATE SCHEMA IF NOT EXISTS clinical;
CREATE SCHEMA IF NOT EXISTS audit;
CREATE SCHEMA IF NOT EXISTS ops;
```

*(If any enum in `0001` was skipped because the script aborted at `CREATE SCHEMA IF NOT EXISTS vault;`, run the remaining `DO $$ BEGIN CREATE TYPE ... EXCEPTION WHEN duplicate_object THEN NULL; END $$;` blocks from the updated `202612060001_schemas_and_enums.sql`.)*

5. **Apply `0002` through `0006` in strict sequential order**:
   - `202612060002_public_platform_and_orgs.sql`
   - `202612060003_vault_and_clinical_tables.sql` (now uses `identity_vault.*`)
   - `202612060004_audit_and_ops_tables.sql`
   - `202612060005_functions_and_triggers.sql` (now defines `identity_vault.has_family_consent(...)`)
   - `202612060006_rls_policies.sql` (now scopes `identity_vault.*` with `anon`/`PUBLIC` revoked)

6. **Apply `supabase/seed.sql`** (idempotent via `ON CONFLICT DO NOTHING`).

---

## 3. Migration History & Idempotency Risks

| Migration | Idempotency Status | Risk & Mitigation |
|---|---|---|
| `0001_schemas_and_enums.sql` | **Safe / Idempotent** | Uses `CREATE EXTENSION IF NOT EXISTS`, `CREATE SCHEMA IF NOT EXISTS`, and `EXCEPTION WHEN duplicate_object THEN NULL`. |
| `0002_public_platform_and_orgs.sql` | **Safe / Idempotent** | Uses `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. |
| `0003_vault_and_clinical_tables.sql` | **Safe / Idempotent** | Uses `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. |
| `0004_audit_and_ops_tables.sql` | **Safe / Idempotent** | Uses `CREATE TABLE IF NOT EXISTS` and `CREATE INDEX IF NOT EXISTS`. |
| `0005_functions_and_triggers.sql` | **Safe / Idempotent** | Uses `CREATE OR REPLACE FUNCTION` and `DROP TRIGGER IF EXISTS ... CREATE TRIGGER`. |
| `0006_rls_policies.sql` | **NOT Idempotent** | `CREATE POLICY` fails with `42710: policy ... already exists` if run twice. Only run once after confirming `pg_policies` has no duplicate CareDose policies. |
| `supabase_migrations.schema_migrations` | **Tracking Risk** | Manual SQL Editor runs do **not** record versions in `supabase_migrations.schema_migrations`. If switching to `supabase db push` later, reconcile with `supabase migration repair --status applied <version>`. |
