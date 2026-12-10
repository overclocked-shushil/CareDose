# CareDose

Multi-tenant medication management platform for old-age homes and NGOs in India.

> **Non-Clinical Safety Boundary:** CareDose is strictly for medication reminders, administration recordkeeping, inventory tracking, operational alerts, and staff-written shift handover note shortening. It does **not** prescribe medicines, diagnose conditions, recommend doses, or make clinical decisions.

---

## Monorepo Structure

```text
CareDose/
├── apps/
│   ├── web/              # Next.js 15 App Router + Tailwind + next-intl (en, hi, kn)
│   ├── api/              # NestJS modular monolith API (/api/health, /api/auth/*, /api/accounts, /api/handovers, /api/summaries)
│   ├── worker/           # BullMQ background worker (handover-generation + planned Phase 2+ stubs)
│   └── llm-gateway/      # Express + Zod isolated SLM gateway (/health, /v1/summarize, /v1/handover)
├── packages/
│   ├── shared/           # Shared types, roles, locales, 8 medication statuses, tokens, handover & safety
│   ├── ui/               # Warm Clinical Clarity components (shadcn/ui + Radix)
│   └── config/           # Shared ESLint, Prettier, and TypeScript configs
├── services/
│   └── slm-inference/    # Python 3.11 FastAPI service loading Falconsai/medical_summarization
├── design-reference/     # Original Stitch design exports (preserved unchanged)
├── docs/                 # Architecture, UI audit, SLM integration, and i18n review docs
├── tests/                # Integration, Playwright E2E (+ axe-core), and golden fixtures
├── docker-compose.yml    # Local Redis (AOF) + self-hosted slm-inference container
└── PROJECT_SUMMARY.md    # Single-file overview of the entire codebase
```

---

## Prerequisites


- **Node.js** `>= 20.11.0`
- **pnpm** `>= 9.0.0` (repo `packageManager` is `pnpm@12.23.0`)
- **Docker & Docker Compose** (for local Redis and self-hosted `slm-inference`)
- **Python** `3.11` (only needed if running `services/slm-inference` or `pytest` outside Docker)

--- checked 10 dec 

## Quick Start (Web Preview Only)

If you only want to run the Next.js frontend and portal shells (no Docker or Python required):

```bash
# 1. Copy environment template
cp .env.example .env

# 2. Install Node workspace dependencies
pnpm install

# 3. Build shared workspace libraries
pnpm --filter @caredose/shared --filter @caredose/ui build

# 4. Start the web app
pnpm --filter @caredose/web dev
```

Open:
- **Home & shell directory:** `http://localhost:3000/en`
- **Design system showcase:** `http://localhost:3000/en/design-system`
- **Hindi / Kannada previews:** `http://localhost:3000/hi/design-system`, `http://localhost:3000/kn/design-system`
- **Portal shells:** `/en/shells/auth`, `/en/shells/family`, `/en/shells/nurse`, `/en/shells/nurse/handover`, `/en/shells/org`, `/en/shells/platform`

---

## Full Stack Setup (with Self-Hosted SLM + Redis)

To run the full shift-handover pipeline end to end:

### 1. Configure Environment Files

Copy the `.env.example` templates into their respective folders (never commit real `.env` or `.env.local` files):

```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
```

Populate `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `apps/api/.env`, and `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, and `NEXT_PUBLIC_API_BASE_URL=http://localhost:3001` in `apps/web/.env.local`.

Verify the SLM & gateway settings in `.env`:

```env
SLM_PROVIDER=inference
SLM_INFERENCE_URL=http://127.0.0.1:8081
SLM_MAX_CONCURRENCY=2
SLM_ENABLED=true
LLM_GATEWAY_PORT=3002
LLM_GATEWAY_URL=http://127.0.0.1:3002
LLM_GATEWAY_SERVICE_TOKEN=replace-with-random-service-token
```

> **Privacy Note:** Public Hugging Face Spaces (`SLM_PROVIDER=hf_space`) are for demos with synthetic data only and are refused when `NODE_ENV=production`. Real resident data must use the self-hosted `slm-inference` service.

### 2. Start Redis & SLM Inference via Docker

```bash
docker compose up -d redis slm-inference

# Wait for model load, then verify health:
curl http://127.0.0.1:8081/health
```

*(First startup downloads `Falconsai/medical_summarization` into the `caredose_hf_cache` Docker volume.)*

### 3. Build Shared Packages & Start Services

```bash
pnpm --filter @caredose/shared --filter @caredose/ui build

# Run each in its own terminal (or via `pnpm dev`):
pnpm --filter @caredose/llm-gateway dev
pnpm --filter @caredose/api dev
pnpm --filter @caredose/worker dev
pnpm --filter @caredose/web dev
```

### Optional: Run `services/slm-inference` Locally Without Docker

```bash
cd services/slm-inference
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app:app --host 127.0.0.1 --port 8081
```

---

## Authentication & Login ID Setup

CareDose uses **Login ID + Password** authentication backed by Supabase Auth with no public self-registration:

- **Login ID formats:** `PAT-XXXXXXXX` (Patient), `FAM-XXXXXXXX` (Family), `NUR-XXXXXXXX` (Nurse/Caregiver), `ADM-XXXXXXXX` (Organization Admin), `SAD-XXXXXXXX` (Super Admin).
- **Account hierarchy:**
  - Super Admin creates Organization Admins (`POST /api/accounts`).
  - Organization Admins create Nurse/Caregiver, Patient, and Family accounts only within their own organization.
- **Database migrations:** Apply the SQL files in `supabase/migrations/` (including `202612080008_login_id_auth_and_accounts.sql`).
- **Bootstrap the first Super Admin (one-time):**

```bash
pnpm --filter @caredose/shared build
pnpm --filter @caredose/api build

# Set BOOTSTRAP_DISPLAY_NAME, BOOTSTRAP_LOCALE (en|hi|kn), and BOOTSTRAP_PASSWORD (>= 12 chars) in your shell:
node apps/api/dist/auth/bootstrap-super-admin.js
```

Sign in at `http://localhost:3000/en/shells/auth` using the generated `SAD-XXXXXXXX` Login ID and password (with `apps/api` running on port `3001`).

---

## Verification & Testing Commands

```bash
# Typecheck all packages and apps
pnpm typecheck

# Build all packages and apps
pnpm build

# Run all Jest unit & integration tests (shared, ui, llm-gateway, api, worker, integration)
pnpm test

# Run Python SLM service tests (offline, model mocked)
services/slm-inference/.venv/bin/pytest services/slm-inference/tests/test_app.py

# Run Playwright E2E + @axe-core/playwright accessibility tests (with web server running)
pnpm exec playwright install chromium
pnpm test:e2e

# Format check
pnpm format:check
```

---

## Documentation

- [Project Summary](PROJECT_SUMMARY.md)
- [Phase 1 Architecture](docs/architecture-phase-1.md)
- [SLM Handover Integration & Phase 2 Checklist](docs/slm-integration.md)
- [Stitch UI Audit](docs/stitch-ui-audit.md)
- [i18n Native Review Tracker](docs/i18n-review.md)
