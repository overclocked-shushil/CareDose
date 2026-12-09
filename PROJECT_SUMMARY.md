# CareDose — Complete Project Summary & Architecture Reference

> **Multi-tenant medication management, administration recordkeeping, and shift handover platform for old-age homes and NGOs in India.**
> **Non-Clinical Safety Boundary:** CareDose is strictly an operational and recordkeeping system for medication reminders, Medication Administration Record (MAR) logging, inventory tracking, operational alerts, and shortening staff-written shift handover notes. It **never** diagnoses conditions, prescribes medications, recommends doses, rates clinical severity, or makes clinical decisions.

---

## 1. Executive Summary & Problem Statement

Elder-care facilities and NGOs in India often rely on paper registers and ad-hoc messaging for daily medication rounds, shift handovers, stock tracking, and family updates. CareDose replaces fragmented manual tracking with a role-isolated, multilingual (`en`, `hi`, `kn`), device-adaptive platform built around three core principles:

1. **Strict Non-Clinical Scope:** Staff record factual events against clinician-prescribed schedules. AI/SLM assistance only **shortens** observation notes already written by staff, with mandatory side-by-side original note review before approval.
2. **DPDP Act 2023 Privacy-by-Design:** Personally Identifiable Information (PII) is envelope-encrypted (AES-256-GCM) inside `identity_vault` and physically separated from de-identified operational records in `clinical`, linked via Mod-36 check-digit Health IDs (`CD-XXXX-XXXX-XXXX`, masked in UI as `CD-****-****-XXXX`).
3. **Zero-Trust Multi-Tenancy:** Every API query and PostgreSQL Row-Level Security (RLS) policy scopes operational data to the caller's verified `organization_id`, role, and staff/consent assignments.

---

## 2. Repository & Technology Stack

- **Package Manager & Orchestrator:** `pnpm@12.23.0` + Turborepo `2.4.4` (`engines.node >= 20.11.0`)
- **Frontend (`apps/web`):** Next.js `15.2.4` App Router, React `19`, TypeScript `5.7.3`, Tailwind CSS, `next-intl` (`en`, `hi`, `kn` in `Asia/Kolkata` IST), `@supabase/ssr`, `lucide-react`
- **Backend API (`apps/api`):** NestJS `10.4.22`, Supabase Auth & PostgreSQL (`@supabase/supabase-js`), AES-256-GCM Identity Vault crypto
- **Isolated LLM/SLM Gateway (`apps/llm-gateway`):** Express + Zod service enforcing service-token auth, PII redaction, 6 output safety validators, per-org rate limiting, and circuit breaker
- **SLM Inference Service (`services/slm-inference`):** Python FastAPI + PyTorch CPU + Hugging Face `transformers` loading `Falconsai/medical_summarization` (~60M params, English-only)
- **Background Worker (`apps/worker`):** BullMQ + Redis `7.4-alpine` (AOF persistence) for scheduled shift-end handover generation (`07:00`, `14:00`, `21:00` IST)
- **Shared Packages:**
  - `packages/shared`: Roles, locales, 8 medication statuses, Login ID helpers, handover state machine, attention keyword matching, safety boundaries, design tokens
  - `packages/ui`: "Warm Clinical Clarity" component library (Radix UI + Tailwind, `>=48px` touch targets, light/dark themes)
  - `packages/config`: Shared ESLint, Prettier, and TypeScript configs
- **Testing & Quality:** Jest `29.7.0`, Playwright `1.50.1` + `@axe-core/playwright`, Python `pytest`

---

## 3. Role Model & Login ID Authentication

CareDose uses structured Login IDs resolved server-side via `public.login_id_directory` (`REVOKE ALL` from `PUBLIC, anon, authenticated`) so internal auth emails are never exposed to the client:

| Role (`user_role`) | Login ID Prefix | Portal Route | Key Capabilities |
|---|---|---|---|
| `super_admin` | `SAD-XXXXXXXX` | `/shells/platform` | Manage organizations, provision `ADM-XXXXXXXX` Org Admins, view aggregate health/circuit metrics & audit metadata, toggle global `slm_enabled` kill switch. **Never** sees resident note text or Identity Vault PII. |
| `org_admin` | `ADM-XXXXXXXX` | `/shells/org` | Register patients/residents (`CD-XXXX-XXXX-XXXX` + optional `PAT-XXXXXXXX`), register nurses/caregivers (`NUR-XXXXXXXX`), create/correct medication schedules, configure shift hours & family visibility, view org audit logs & alerts. |
| `nurse_caregiver` | `NUR-XXXXXXXX` | `/shells/nurse` | View assigned residents (masked Health IDs), record append-only MAR events across the 8-status vocabulary, generate/review/edit/acknowledge shift handovers, view shift schedule & alerts. |
| `patient_family` | `PAT-XXXXXXXX` / `FAM-XXXXXXXX` | `/shells/family` | Read-only portal for own record (`patient_user_id`) or active consented resident (`identity_vault.family_consents`): today's schedule, recorded vitals, administration history, notifications, and nurse-approved updates (only if org enables `family_visible_updates`). |

- **First-Login Security:** Backend-provisioned temporary passwords enforce `must_change_password = true` until changed via `POST /api/auth/change-password`.

---

## 4. Database Architecture (`supabase/migrations/`)

15 additive, non-destructive SQL migrations (`202612060001` through `202612090005`) organize PostgreSQL into 5 isolated schemas with `ENABLE` + `FORCE ROW LEVEL SECURITY`:

1. **`public` (Platform & Tenant Metadata):**
   - `organizations`, `organization_settings` (`slm_enabled`, `family_visible_updates`, `shift_start_hours_ist`), `organization_members` (`is_primary_admin`), `organization_staff`, `organization_invitations`, `organization_subscriptions`
   - `user_profiles` (`login_id`, `account_type`, `must_change_password`, `preferred_locale`, `is_active`), `platform_admins`, `platform_config` (`id = 'global'`, `slm_enabled`), `role_permissions`, `login_id_directory`
2. **`identity_vault` (AES-256-GCM Encrypted PII — `service_role` only):**
   - `patient_identities` / `resident_identities` (encrypted names, DOB, contacts, address + wrapped DEK)
   - `patient_authorizations` / `family_consents` (append-only consent & representative records)
   - `staff_identities` (encrypted staff/admin contact & registration details)
   - `organization_contacts` (encrypted organization contact person/email/phone)
3. **`clinical` (De-Identified Operational Zone):**
   - `patient_records` (keyed by `health_id`, `org_id`, `assigned_staff_id`, `patient_user_id`, room/bed, status)
   - `medication_schedules` (active schedules in IST; write-restricted to `org_admin`)
   - `medication_administration_events` (strict **append-only** via `prevent_mutation()` trigger; 8 statuses: `upcoming`, `due`, `overdue`, `administered`, `delayed`, `refused`, `not_given`, `missed`)
   - `vital_logs`, `staff_shifts`, `inventory_items` (`expiry_date`, auto-computed `alert_state`), `inventory_movements` (append-only with composite `(item_id, organization_id)` FK), `care_updates`, `notifications`, `operational_alerts`
   - `handover_drafts`, `handover_entries`, `handover_versions` (append-only version snapshots with state machine guard `draft -> reviewed -> acknowledged` / `superseded`)
4. **`audit` (Append-Only Compliance Trail):**
   - `audit.audit_events` (`prevent_mutation()` enforced; logs actor, role, org, action, resource ID, and `sourceHash` — never plaintext PII, passwords, or clinical notes)
5. **`ops` (Non-PII Telemetry):**
   - `service_health_snapshots`, `job_queue_snapshots`, `slm_gateway_metrics`

---

## 5. Shift Handover & SLM Summarization Pipeline

### End-to-End Flow
```text
Nurse clicks "Generate now" (or BullMQ shift-end job fires)
  └─> apps/api (HandoverService + SupabaseHandoverRepository)
        ├─ Collects shift MAR events + factual observation notes
        ├─ Strips resident names & bed numbers before AI call
        └─> apps/llm-gateway (POST /v1/handover, Bearer service token)
              ├─ Input safety: PII redaction, non-Latin script check (hi/kn passthrough), <30-word passthrough
              ├─ Provider adapter (SLM_PROVIDER):
              │    • stub (Demo/Mock mode): StubSlmProvider shortens text deterministically while preserving negations
              │    • inference (Full SLM mode): calls services/slm-inference (/summarize, Falconsai/medical_summarization)
              ├─ Output safety (6 validators): non-empty & shorter, number/time grounding, named-entity grounding,
              │    negation preservation, banned advice filter, 4-gram repetition guard
              └─ Fallback on any failure: returns original note with validated=false & fallbackReason
        ├─ Re-attaches resident display name & room/bed; extracts neutral attention keywords
        └─ Saves draft + v1 snapshot to clinical.handover_drafts / handover_entries / handover_versions
```

### Key Safeguards in the UI (`/shells/nurse/handover`)
- Every AI summary carries an **"AI-generated summary"** badge and a collapsible **"Original observations"** panel.
- **"Mark reviewed"** is disabled until the nurse expands and verifies original notes for every resident with an AI summary.
- Nurse edits set `humanEdited = true` and append a new version to `handover_versions` while preserving `originalAiSummary`.
- Incoming nurse clicks **"Acknowledge"** (`NurseConfirmDialog` confirmation required).
- Includes a print-friendly `@media print` handover sheet layout.
- If the SLM is unavailable or disabled, the handover falls back gracefully to original notes with a clear notice (`"Original note (summary unavailable)"`) and never blocks shift handover.

---

## 6. Backend API Endpoints (`apps/api` on `http://localhost:3001/api`)

- **Health & Auth:** `GET /api`, `GET /api/health`, `POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/change-password`
- **Super Admin:** `GET/POST /api/organizations`, `GET/POST /api/accounts`, `GET/PATCH /api/accounts/:userId`, `PATCH /api/accounts/:userId/status`, `POST /api/accounts/:userId/reset-password`
- **Org Admin People & Schedules:** `GET/POST /api/patients`, `POST /api/patients/:healthId/provision-account`, `GET/POST /api/staff`, `GET/POST/PATCH /api/medication-schedules`
- **Nurse Workspace:** `GET /api/nurse/dashboard`, `GET /api/nurse/residents`, `GET /api/nurse/residents/:healthId`, `GET /api/nurse/mar`, `POST /api/nurse/mar/:scheduleId/events`, `GET /api/nurse/shifts`, `GET /api/nurse/alerts`, `POST /api/nurse/alerts/:alertId/acknowledge`, `GET /api/nurse/inventory`
- **Patient / Family Portal:** `GET /api/patient/dashboard`, `GET /api/patient/history`, `GET /api/patient/updates`, `GET /api/patient/notifications`, `PATCH /api/patient/notifications/:id/read`, `POST /api/patient/notifications/read-all`
- **Handover & Summaries:** `GET /api/handovers`, `GET /api/handovers/:id`, `POST /api/handovers/generate`, `POST /api/handovers/:id/review`, `POST /api/handovers/:id/acknowledge`, `POST /api/summaries`

---

## 7. Running Locally & Presentation Demo Setup

### Active Service Ports
- **Web App (`@caredose/web`):** `http://localhost:3002` (or `3000`)
- **NestJS API (`@caredose/api`):** `http://localhost:3001/api`
- **LLM Gateway (`@caredose/llm-gateway`):** `http://127.0.0.1:4020` (`SLM_PROVIDER=stub` for reliable instant mock summarization during demos; `SLM_PROVIDER=inference` for live T5 inference)
- **SLM Inference (`services/slm-inference`):** `http://127.0.0.1:8081` (`Falconsai/medical_summarization`)
- **Redis (`127.0.0.1:6379`) + BullMQ Worker (`@caredose/worker`)**

### Demo Walkthrough for Presentation
1. **Super Admin (`SAD-XXXXXXXX`):** Sign in at `/en/shells/auth` → view Organizations & Organization Admins (`/shells/platform/admins`), Platform Config (`/shells/platform/config`), and Monitoring (`/shells/platform/monitoring`).
2. **Org Admin (`ADM-XXXXXXXX`):** Manage Residents (`/shells/org/patients`), Nurses (`/shells/org/nurses`), and Medication Schedules (`/shells/org/medications`).
3. **Nurse (`NUR-XXXXXXXX`):** Open MAR Schedule (`/shells/nurse`), record a medication event with a factual observation note, then open **Handover** (`/shells/nurse/handover`) and click **Generate now** → demonstrates instant validated summary generation via the gateway (`SLM_PROVIDER=stub`), attention keywords, side-by-side original note expansion, **Mark reviewed**, and **Acknowledge**.
4. **Patient / Family (`PAT-XXXXXXXX` / `FAM-XXXXXXXX`):** View read-only medication schedule, administration history, care updates, and notifications scoped strictly to the authorized resident.
5. **Multilingual & Theme Demo:** Switch between **English**, **Hindi (`hi`)**, and **Kannada (`kn`)** and toggle **Light / Dark** mode in the shell header.
