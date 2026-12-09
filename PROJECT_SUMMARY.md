# CareDose — Complete Project Summary & Status

> **Multi-tenant medication management platform for old-age homes and NGOs in India.**
> **Current Status:** Active Phase 1 → Phase 2 transition — Design system, portal shells, SLM shift-handover pipeline, and **live Supabase Auth + PostgreSQL + Identity Vault** integration for Super Admin, Organization provisioning, and Organization Admin management.
> **Non-Clinical Safety Boundary:** CareDose is strictly for medication reminders, administration recordkeeping, inventory tracking, operational alerts, and staff-written shift handover note shortening. It does **not** prescribe medicines, diagnose conditions, recommend doses, or make clinical decisions.

---

## 1. Repository & Tooling Overview

- **Package Manager:** `pnpm@12.23.0` (`engines.pnpm >= 9.0.0`, `engines.node >= 20.11.0`)
- **Monorepo Orchestrator:** Turborepo `2.4.4` (`turbo.json`) with `build`, `dev`, `lint`, `typecheck`, `test`
- **Language:** TypeScript `5.7.3` + Python `3.11` (`services/slm-inference`)
- **Testing & Quality:** Jest `29.7.0`, Playwright `1.50.1` + `@axe-core/playwright`, pytest, ESLint `9.19.0`, Prettier `3.4.2`
- **Local Infrastructure (`docker-compose.yml`):**
  - `redis:7.4-alpine` (AOF enabled, bound to `127.0.0.1:6379`)
  - `slm-inference` (FastAPI + PyTorch CPU, bound to `127.0.0.1:8081`, named HF cache volume)

---

## 2. Monorepo Structure

```text
CareDose/
├── apps/
│   ├── web/              # Next.js 15.2.4 App Router + Tailwind + next-intl (en, hi, kn) + Supabase SSR
│   ├── api/              # NestJS 10.4.22 API (Auth, Organizations, Accounts, Handover, Summary, Health)
│   ├── worker/           # BullMQ background worker (handover-generation + planned Phase 2+ stubs)
│   └── llm-gateway/      # Express + Zod isolated SLM gateway (/health, /v1/summarize, /v1/handover)
├── packages/
│   ├── shared/           # Roles, locales, 8 medication statuses, Login IDs, handover & safety rules, tokens
│   ├── ui/               # Warm Clinical Clarity UI library (22 Radix + Tailwind components)
│   └── config/           # Shared ESLint, Prettier, and TypeScript configs
├── services/
│   └── slm-inference/    # Python FastAPI service loading Falconsai/medical_summarization
├── supabase/
│   └── migrations/       # 12 SQL migrations (schemas, enums, tables, triggers, RLS, Identity Vault)
├── design-reference/     # Original Stitch design system doc + 16 HTML screen exports
├── docs/                 # Architecture, Stitch UI audit, SLM integration, i18n review tracker
└── tests/                # Jest integration, Playwright E2E (+ axe-core), and golden fixtures
```

---

## 3. Supabase Database & Security Architecture (`supabase/migrations/`)

12 additive SQL migrations (`202612060001` through `202612090002`) establish 5 separated schemas with `ENABLE` + `FORCE ROW LEVEL SECURITY`:

- **`public` (Platform & Tenant Management):**
  - `organizations` (with `organization_type`, `registration_number`, `contact_person`, `city`, `state`, `pin_code`, `status`)
  - `organization_settings`, `organization_members` (with `is_primary_admin` partial unique index), `organization_invitations`, `organization_subscriptions`
  - `user_profiles` (`login_id`, `account_type`, `must_change_password`, `is_active`, `preferred_locale`)
  - `platform_admins`, `platform_config`, `role_permissions`
  - `login_id_directory` (server-only Login ID `PAT/FAM/NUR/ADM/SAD-XXXXXXXX` → internal Auth email mapping; `REVOKE ALL` from `PUBLIC, anon, authenticated`)
- **`identity_vault` (DPDP Act AES-256-GCM Envelope-Encrypted PII):**
  - `resident_identities` (`CD-XXXX-XXXX-XXXX` Mod-36 check-digit Health IDs + encrypted resident PII)
  - `family_consents`
  - `staff_identities` (encrypted Org Admin / staff email & mobile number)
  - `organization_contacts` (encrypted organization contact PII)
  - Zero plaintext PII and zero encryption keys stored in PostgreSQL; `service_role` backend-only access.
- **`clinical` (De-Identified Operational Zone):**
  - Medication schedules, MAR events, vital logs, staff shifts, inventory, care updates, notifications, operational alerts, and `handover_drafts` / `handover_entries` / `handover_versions`.
- **`audit` (Append-Only Immutable Compliance Trail):**
  - `audit.audit_events` recording auth, organization provisioning, org-admin lifecycle, and handover events without plaintext PII or passwords.
- **`ops` (Non-PII Platform Telemetry):**
  - `service_health_snapshots`, `job_queue_snapshots`, `slm_gateway_metrics`.

---

## 4. Applications (`apps/`)

### 4.1 `apps/web` (`@caredose/web`)
- **Framework:** Next.js `15.2.4` App Router, Tailwind CSS, `next-intl` (`en`, `hi`, `kn` in `Asia/Kolkata` IST), Supabase SSR (`@supabase/ssr` middleware + `AuthProvider`).
- **Routes (`src/app/[locale]/`):**
  - `/` & `/design-system` — Home & Warm Clinical Clarity showcase
  - `/unauthorized` — Role access denial page
  - `/shells/auth` (+ `/forgot-password`, `/reset-password`) — Login ID sign-in & mandatory first-login temporary password change
  - `/shells/platform` — Super Admin console with live Organizations directory + Create Organization modal
  - `/shells/platform/admins` — Super Admin **Organization Admins** console (KPI cards, search/filter/pagination, Create Admin with one-time backend-generated `ADM-XXXXXXXX` + temporary password, View/Edit/Activate-Deactivate/Reset Password)
  - `/shells/platform/{audit,config,monitoring}` — Audit log, global `slm.enabled` kill switch, SLM & circuit-breaker metrics
  - `/shells/nurse` (+ `/handover`, `/residents`, `/shift`, `/alerts`) — Nurse MAR, shift handover with `@media print`, expandable original notes, and graceful SLM fallback
  - `/shells/org` (+ `/staff`, `/inventory`, `/alerts`) — Org Admin overview, handover settings, alerts, staff & inventory
  - `/shells/family` (+ `/history`, `/updates`, `/notifications`) — Read-only family portal with org-gated, nurse-approved care updates

### 4.2 `apps/api` (`@caredose/api`)
- **Framework:** NestJS `10.4.22` (`http://localhost:3001/api`), loading `apps/api/.env` via `src/env.ts`.
- **Auth & RBAC (`src/auth/`):**
  - `SupabaseAuthGuard` + `RolesGuard` verifying Supabase JWTs, `organization_members.status`, and `must_change_password` enforcement
  - `AuthController` (`POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password`)
  - `OrganizationsController` (`GET /api/organizations`, `POST /api/organizations` with `identity_vault.organization_contacts` encryption & audit)
  - `AccountsController` (`POST /api/accounts`, `GET /api/accounts`, `GET /api/accounts/:userId`, `PATCH /api/accounts/:userId`, `PATCH /api/accounts/:userId/status`, `POST /api/accounts/:userId/reset-password`) with `identity_vault.staff_identities` encryption, compensating cleanup, and `audit.audit_events` logging
- **Handover & Summary (`src/handover/`, `src/summary/`):**
  - In-memory repository adapters (ready for Phase 2 Postgres swap) + `GatewayClient` calling `apps/llm-gateway`
  - `/api/handovers/*`, `/api/summaries`, and `/api/health`

### 4.3 `apps/llm-gateway` (`@caredose/llm-gateway`) & `services/slm-inference`
- Express + Zod isolated gateway (`GET /health`, `POST /v1/generate`, `POST /v1/summarize`, `POST /v1/handover` on port `3002`) with constant-time service-token auth, PII redaction, language/length gates, 6 output safety validators, per-org rate limiting, and circuit breaker.
- Python 3.11 FastAPI service (`services/slm-inference`) loading `Falconsai/medical_summarization` (~60M params, English-only) with 400-token chunking and `<30`-word passthrough.

### 4.4 `apps/worker` (`@caredose/worker`)
- BullMQ worker (`handover-generation` repeatable shift jobs per org at `07:00`, `14:00`, `21:00` IST with retries and fallback alerting) plus 4 documented Phase 2+ stub queues (`dose-reminders`, `dose-overdue-alerts`, `inventory-restock`, `report-generation`).

---

## 5. Current Project Status & Next Milestones

### Completed
- Warm Clinical Clarity design system (`@caredose/ui`), shared domain types (`@caredose/shared`), and 3-locale i18n (`en`, `hi`, `kn`).
- Large Print feature completely removed; `@media print` handover sheet added.
- End-to-end SLM handover pipeline (`services/slm-inference` → `apps/llm-gateway` → `apps/api` → `apps/worker` → `apps/web`).
- Live Supabase Auth Login ID system, `SupabaseAuthGuard` + `must_change_password` enforcement, Super Admin Organizations provisioning, and Super Admin Organization Admins management with `identity_vault` AES-256-GCM envelope encryption and `audit.audit_events`.

### Remaining for Phase 2+
- Replace in-memory handover/audit repositories in `apps/api` with `pg` parameterized queries against `clinical.handover_*` and `audit.audit_events`.
- Implement clinical workflows for Nurse MAR administration, Org Admin staff/resident onboarding, and Family consent management against live Supabase tables.
- Activate the 4 remaining BullMQ queues (`dose-reminders`, `dose-overdue-alerts`, `inventory-restock`, `report-generation`).
- Complete native-speaker review of `hi`/`kn` handover strings ([docs/i18n-review.md](docs/i18n-review.md)) and DPDP Act 2023 production hardening ([docs/slm-integration.md](docs/slm-integration.md)).

---

## 6. Running Locally (macOS Note)

- If Node.js encounters `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` when calling Supabase over HTTPS, set `NODE_EXTRA_CA_CERTS=/etc/ssl/cert.pem` when starting `apps/web` and `apps/api`.
- Current dev ports: Web (`http://localhost:3002`), API (`http://localhost:3001/api`), LLM Gateway (`http://127.0.0.1:3002` or configured port), SLM Inference (`http://127.0.0.1:8081`), Redis (`127.0.0.1:6379`).
