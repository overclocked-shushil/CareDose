# CareDose — Complete Project Summary & Status

> **Multi-tenant medication management platform for old-age homes and NGOs in India.**
> **Current Status:** Live Supabase Auth + PostgreSQL + Identity Vault integration across Super Admin, Organization Admin (People & Medication Schedules), Nurse/Caregiver (MAR, Handover, Alerts, Shifts), and Patient/Family portals, integrated with the isolated LLM Gateway and FastAPI SLM inference service.
> **Non-Clinical Safety Boundary:** CareDose is strictly for medication reminders, administration recordkeeping, inventory tracking, operational alerts, and staff-written shift handover note shortening. It does **not** prescribe medicines, diagnose conditions, recommend doses, or make clinical decisions.

---

## 1. Repository & Tooling Overview

- **Package Manager:** `pnpm@12.23.0` (`engines.pnpm >= 9.0.0`, `engines.node >= 20.11.0`)
- **Monorepo Orchestrator:** Turborepo `2.4.4` (`turbo.json`) with `build`, `dev`, `lint`, `typecheck`, `test`
- **Language:** TypeScript `5.7.3` + Python (`services/slm-inference`, launched via `start.mjs` using `.venv`, Windows `py -0p`, or `python3`)
- **Testing & Quality:** Jest `29.7.0`, Playwright `1.50.1` + `@axe-core/playwright`, pytest, ESLint `9.19.0`, Prettier `3.4.2`
- **Local Infrastructure (`docker-compose.yml`):**
  - `redis:7.4-alpine` (AOF enabled, bound to `127.0.0.1:6379`)
  - `slm-inference` (FastAPI + PyTorch CPU, bound to `127.0.0.1:8081`, also started automatically by root `pnpm dev`)

---

## 2. Monorepo Structure

```text
CareDose/
├── apps/
│   ├── web/              # Next.js 15.2.4 App Router + Tailwind + next-intl (en, hi, kn) + Supabase SSR
│   ├── api/              # NestJS 10.4.22 API (Auth, Orgs, Accounts, People, Med Schedules, Nurse, Patient Portal, Handover, Summary, Audit, Health)
│   ├── worker/           # BullMQ background worker (handover-generation + planned Phase 2+ stubs)
│   └── llm-gateway/      # Express + Zod isolated SLM gateway (/health, /ready, /v1/generate, /v1/summarize, /v1/handover)
├── packages/
│   ├── shared/           # Roles, locales, 8 medication statuses, Login IDs, handover & safety rules, tokens
│   ├── ui/               # Warm Clinical Clarity UI library (Radix + Tailwind components)
│   └── config/           # Shared ESLint, Prettier, and TypeScript configs (including root ./tsconfig.*.json exports for ts-node)
├── services/
│   └── slm-inference/    # Python FastAPI service (/health, /ready, /summarize) loading Falconsai/medical_summarization
├── supabase/
│   └── migrations/       # 15 SQL migrations (202612060001 through 202612090005)
├── design-reference/     # Original Stitch design system doc + 16 HTML screen exports
├── docs/                 # Architecture, Stitch UI audit, SLM integration, i18n review tracker
└── tests/                # Jest integration, Playwright E2E (+ axe-core), and golden fixtures
```

---

## 3. Supabase Database & Security Architecture (`supabase/migrations/`)

15 additive SQL migrations (`202612060001` through `202612090005`) establish 5 separated schemas with `ENABLE` + `FORCE ROW LEVEL SECURITY`:

- **`public` (Platform & Tenant Management):**
  - `organizations` (`organization_type`, `registration_number`, `contact_person`, `city`, `state`, `pin_code`, `status`, `plan`, `region`)
  - `organization_settings`, `organization_members` (with `is_primary_admin` partial unique index), `organization_invitations`, `organization_subscriptions`
  - `organization_staff` (`org_id`, `user_id`, `employee_id`, `staff_role`, `employment_status`, `joining_date`, `preferred_locale`)
  - `user_profiles` (`login_id`, `account_type`, `must_change_password`, `is_active`, `preferred_locale`)
  - `platform_admins`, `platform_config` (`id = 'global'`, `slm_enabled`), `role_permissions`
  - `login_id_directory` (server-only Login ID `PAT/FAM/NUR/ADM/SAD-XXXXXXXX` → internal Auth email mapping with FK to `user_profiles`; `REVOKE ALL` from `PUBLIC, anon, authenticated`)
- **`identity_vault` (DPDP Act AES-256-GCM Envelope-Encrypted PII):**
  - `patient_identities` / `resident_identities` (`CD-XXXX-XXXX-XXXX` Mod-36 check-digit Health IDs + encrypted resident & emergency contact PII)
  - `patient_authorizations` / `family_consents` (append-only consent and legally authorized representative records)
  - `staff_identities` (encrypted Org Admin / Nurse / Caregiver identity, contact, and professional registration fields)
  - `organization_contacts` (encrypted organization contact PII)
  - Zero plaintext PII and zero encryption keys stored in PostgreSQL; `service_role` backend-only access.
- **`clinical` (De-Identified Operational Zone):**
  - `patient_records` (keyed by `health_id`, `org_id`, `assigned_staff_id`, `patient_user_id`, room/bed, status)
  - `medication_schedules` (`organization_id`, `health_id`, `medication_name`, `dose_label`, `prescribing_clinician_ref`, `frequency_label`, `scheduled_window`, `scheduled_time_ist`, `start_date`, `end_date`, `is_active`, `created_by`, `updated_by`; write RLS restricted to `org_admin`, read RLS for `org_admin`, `nurse_caregiver`, and consented family)
  - `medication_administration_events` (append-only MAR events: `administered`, `refused`, `delayed`, `not_given`, `missed` with `recorded_by`, `recorded_at`, `operational_notes`, `event_history`)
  - `vital_logs`, `staff_shifts`, `inventory_items`, `inventory_movements` (composite `(item_id, organization_id)` FK), `care_updates`, `notifications`, `operational_alerts`
  - `handover_drafts`, `handover_entries`, `handover_versions` (UUID primary keys, append-only version snapshots preserving `originalObservations` and `originalAiSummary`)
- **`audit` (Append-Only Immutable Compliance Trail):**
  - `audit.audit_events` recording auth, organization provisioning, account lifecycle, patient/staff management, medication schedule creation/corrections, MAR events, and handover workflow events without plaintext PII or passwords.
- **`ops` (Non-PII Platform Telemetry):**
  - `service_health_snapshots`, `job_queue_snapshots`, `slm_gateway_metrics`.

---

## 4. Applications (`apps/`)

### 4.1 `apps/web` (`@caredose/web`)
- **Framework:** Next.js `15.2.4` App Router, Tailwind CSS, `next-intl` (`en`, `hi`, `kn` in `Asia/Kolkata` IST), Supabase SSR (`@supabase/ssr` middleware + `AuthProvider`).
- **Authentication Flow:** Login ID (`PAT`/`FAM`/`NUR`/`ADM`/`SAD-XXXXXXXX`) resolution via `POST /api/auth/login`, mandatory first-login password change (`must_change_password = true`) enforced by `AuthProvider` state machine and backend guards.
- **Routes (`src/app/[locale]/`):**
  - `/` & `/design-system` — Home & Warm Clinical Clarity showcase
  - `/unauthorized` — Role access denial page
  - `/shells/auth` (+ `/forgot-password`, `/reset-password`) — Login ID sign-in & mandatory first-login temporary password change
  - `/shells/platform` — Super Admin console with live Organizations directory + Create Organization modal
  - `/shells/platform/admins` — Super Admin **Organization Admins** console (create `ADM-XXXXXXXX` + one-time temporary password, View/Edit/Activate-Deactivate/Reset Password)
  - `/shells/platform/{audit,config,monitoring}` — Audit log, global `slm_enabled` kill switch, SLM & circuit-breaker metrics
  - `/shells/org` (+ `/patients`, `/nurses`, `/medications`, `/staff`, `/inventory`, `/alerts`) — Org Admin overview, People Management (Patients/Residents registration + optional `PAT-XXXXXXXX` provisioning, Nurses/Caregivers registration + `NUR-XXXXXXXX` provisioning), **Medication Schedules** management (create, auditable correction, activate/deactivate, history), shifts, inventory, and alerts
  - `/shells/nurse` (+ `/handover`, `/residents`, `/shift`, `/alerts`) — Nurse MAR dashboard with **Record Medication Event** modal (`Administered`, `Refused`, `Delayed`, `Not Given` + factual observations), live Shift Overview, Resident details, Alerts, and Shift Handover (`@media print`, AI vs human-edited summary distinction, expandable original notes, `Mark Reviewed` / `Acknowledge`)
  - `/shells/family` (+ `/history`, `/updates`, `/notifications`) — Read-only patient/family portal backed by `/api/patient/*` with active consent and nurse-approved update enforcement

### 4.2 `apps/api` (`@caredose/api`)
- **Framework:** NestJS `10.4.22` (`http://localhost:3001/api`), loading `apps/api/.env` via `src/env.ts`.
- **Auth & RBAC (`src/auth/`):**
  - `SupabaseAuthGuard` + `RolesGuard` verifying Supabase JWTs, `organization_members.status`, and `must_change_password` enforcement
  - `AuthController` (`POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password`)
  - `OrganizationsController` (`GET /api/organizations`, `POST /api/organizations` with `identity_vault.organization_contacts` encryption & audit)
  - `AccountsController` (`/api/accounts/*` with `identity_vault.staff_identities` encryption, compensating cleanup, and `audit.audit_events` logging)
- **People, Medication Schedules, Nurse & Patient Portals:**
  - `PeopleController` (`/api/patients/*` including `POST /api/patients/:healthId/provision-account`, `/api/staff/*`)
  - `MedicationSchedulesController` (`/api/medication-schedules/*`, `@Roles('org_admin')` only, auditable corrections with required `correctionReason`)
  - `NurseController` (`/api/nurse/dashboard`, `/residents`, `/mar`, `/mar/:scheduleId/events`, `/shifts`, `/alerts`, `/inventory`)
  - `PatientPortalController` (`/api/patient/dashboard`, `/history`, `/updates`, `/notifications`)
- **Handover & Summary (`src/handover/`, `src/summary/`):**
  - `SupabaseHandoverRepository` backed by PostgreSQL (`clinical.handover_*`, `clinical.medication_administration_events`, `public.platform_config`, `audit.audit_events`) + `GatewayClient` calling `apps/llm-gateway`
  - `/api/handovers/*`, `/api/summaries`, and `/api/health`

### 4.3 `apps/llm-gateway` (`@caredose/llm-gateway`) & `services/slm-inference`
- Express + Zod isolated gateway (`GET /health`, `GET /ready`, `POST /v1/generate`, `POST /v1/summarize`, `POST /v1/handover` on port `4020`) with constant-time service-token auth, PII redaction, language/length gates, 6 output safety validators (including strict number/time and named-entity source grounding), per-org rate limiting, and circuit breaker.
- Python FastAPI service (`services/slm-inference` on port `8081` with `/health`, `/ready`, `/summarize`) loading `Falconsai/medical_summarization` (~60M params, English-only) with 400-token chunking and `<30`-word passthrough.

### 4.4 `apps/worker` (`@caredose/worker`)
- BullMQ worker (`handover-generation` repeatable shift jobs per org at `07:00`, `14:00`, `21:00` IST with retries and fallback alerting) plus 4 documented Phase 2+ stub queues (`dose-reminders`, `dose-overdue-alerts`, `inventory-restock`, `report-generation`).

---

## 5. Environment Configuration (`.env.example` — Names Only)

- **Web (`apps/web/.env.local`):** `NEXT_PUBLIC_APP_NAME`, `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_DEFAULT_TIMEZONE`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- **API (`apps/api/.env`):** `API_PORT`, `NODE_ENV`, `CORS_ORIGIN`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL`, `LLM_GATEWAY_URL`, `LLM_GATEWAY_SERVICE_TOKEN` (plus Identity Vault encryption key configuration)
- **LLM Gateway & SLM:** `LLM_GATEWAY_PORT` (`4020`), `LLM_PROVIDER`, `SLM_PROVIDER` (`inference` | `hf_space` | `stub`), `SLM_INFERENCE_PORT` (`8081`), `SLM_INFERENCE_URL`, `SLM_MAX_CONCURRENCY`, `SLM_ENABLED`
- **Redis & Worker:** `REDIS_HOST` (`127.0.0.1`), `REDIS_PORT` (`6379`), `WORKER_CONCURRENCY`, `SHIFT_MORNING_END_IST`, `SHIFT_AFTERNOON_END_IST`, `SHIFT_NIGHT_END_IST`

---

## 6. Running Locally

- Start all 5 services from the repository root with `pnpm dev`:
  - **Web:** `http://localhost:3000`
  - **API:** `http://localhost:3001/api`
  - **LLM Gateway:** `http://127.0.0.1:4020` (`/ready` checks SLM readiness)
  - **SLM Inference:** `http://127.0.0.1:8081` (`/ready` confirms `Falconsai/medical_summarization` loaded)
  - **Worker:** Background BullMQ process (requires Redis on `127.0.0.1:6379`)
- **macOS TLS Note:** If Node.js encounters `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` when calling Supabase over HTTPS, set `NODE_EXTRA_CA_CERTS=/etc/ssl/cert.pem`.
