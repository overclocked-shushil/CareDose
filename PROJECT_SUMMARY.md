# CareDose — Complete Project Summary

> **Multi-tenant medication management platform for old-age homes and NGOs in India.**
> **Current Phase:** Phase 1 — Project Setup, Design System Foundation, Portal Shells & Service Scaffolds.
> **Non-Clinical Safety Boundary:** CareDose is strictly for medication reminders, administration recordkeeping, inventory tracking, and operational alerts. It does **not** prescribe medicines, diagnose conditions, recommend doses, or make clinical decisions.

---

## 1. Repository & Tooling Overview

- **Package Manager:** `pnpm@12.23.0` (`package.json` updated from `9.15.4`; `engines.pnpm >= 9.0.0`, `engines.node >= 20.11.0`)
- **Monorepo Orchestrator:** Turborepo `2.4.4` (`turbo.json`) with tasks: `build`, `dev`, `lint`, `typecheck`, `test`
- **Language:** TypeScript `5.7.3`
- **Code Quality:** ESLint `9.19.0`, Prettier `3.4.2`, Jest `29.7.0`, Playwright `1.50.1`
- **Local Infrastructure:** `docker-compose.yml` defines a loopback-bound `redis:7.4-alpine` (`127.0.0.1:6379`) for future BullMQ queues.

### Root Scripts (`package.json`)

| Script | Command | Purpose |
| :--- | :--- | :--- |
| `dev` | `turbo run dev` | Run dev servers across workspaces |
| `build` | `turbo run build` | Build all packages and apps |
| `lint` | `turbo run lint` | Lint all workspaces |
| `typecheck` | `turbo run typecheck` | Typecheck all workspaces |
| `test` | `turbo run test && pnpm test:integration` | Run unit & integration tests |
| `test:integration` | `jest --config tests/jest.config.ts` | Run integration suite |
| `test:e2e` | `playwright test --config tests/playwright.config.ts` | Run Playwright E2E tests |
| `format` / `format:check` | `prettier ...` | Format or verify formatting |

---

## 2. Monorepo Structure

```text
CareDose/
├── apps/
│   ├── web/              # Next.js 15.2.4 App Router + Tailwind + next-intl (en, hi, kn)
│   ├── api/              # NestJS 10.4.22 modular monolith API scaffold (/api/health)
│   ├── worker/           # Background worker Phase 1 stub (future BullMQ + Redis)
│   └── llm-gateway/      # Express + Zod isolated LLM gateway stub (port 3002)
├── packages/
│   ├── shared/           # Shared types, roles, locales, 8 medication statuses, tokens, safety
│   ├── ui/               # Warm Clinical Clarity UI component library (Radix + Tailwind)
│   └── config/           # Shared ESLint, Prettier, and TypeScript configs
├── design-reference/     # Original Stitch design system doc + 16 HTML screen exports
├── docs/                 # Phase 1 architecture & Stitch UI audit
├── tests/                # Jest integration & Playwright E2E test suites
├── docker-compose.yml    # Local Redis 7.4 Alpine container
├── turbo.json            # Turborepo pipeline configuration
└── pnpm-workspace.yaml   # Workspace package globs
```

---

## 3. Applications (`apps/`)

### 3.1 `apps/web` (`@caredose/web`)
- **Framework:** Next.js `15.2.4` (App Router) with Tailwind CSS and `next-intl` (`3.26.3`).
- **Localization:** English (`en`), Hindi (`hi`), and Kannada (`kn`) via `apps/web/messages/{en,hi,kn}.json`, `src/i18n/routing.ts`, `src/i18n/request.ts`, and `src/middleware.ts`, with `Asia/Kolkata` (IST) formatting.
- **Device-Adaptive Architecture:**
  - `src/hooks/useDeviceLayout.ts`
  - `src/layouts/MobileLayout.tsx`, `TabletLayout.tsx`, `DesktopLayout.tsx`
  - `src/components/shared/DeviceAdaptiveSwitch.tsx`
- **Routes (`src/app/[locale]/`):**
  - `/` (`page.tsx`) — Home & shell directory
  - `/design-system` (`design-system/page.tsx`) — Warm Clinical Clarity design system showcase
  - `/shells/auth` — Sign-in & role entry shell (Patient/Family consent code vs. Staff/Admin work email)
  - `/shells/family` (+ `/history`, `/notifications`, `/updates`) — Patient & family read-only portal shell (language switcher, consent & care team)
  - `/shells/nurse` (+ `/alerts`, `/residents`, `/shift`) — Nurse & caregiver MAR log, shift residents, and alerts/holds shell
  - `/shells/org` (+ `/alerts`, `/inventory`, `/staff`) — Organization administrator facility overview, staff shifts, inventory, and alerts shell
  - `/shells/platform` (+ `/audit`, `/config`, `/monitoring`) — Platform super administrator tenant console, global audit, config, and monitoring shell
- **Workspace State & Components:**
  - `src/components/shared/`: Shell frames (`FamilyShellFrame`, `NurseShellFrame`, `OrgShellFrame`, `PlatformShellFrame`), `LocalizedStatusBadge`, `NurseConfirmDialog`, `workspace-data.ts`, and `use*Workspace.ts` hooks.
  - Role-specific views under `src/components/{desktop,tablet,mobile,family,nurse,org,platform}/`.

### 3.2 `apps/api` (`@caredose/api`)
- **Framework:** NestJS `10.4.22` modular monolith scaffold.
- **Current Modules:** `AppModule` (`src/app.module.ts`) importing `HealthModule` (`src/health/`), exposing `/api/health`.
- **Phase 2+ Plan:** Supabase Auth + RBAC (`super_admin`, `org_admin`, `nurse_caregiver`, `patient_family`), Supabase PostgreSQL via `pg` + parameterized SQL (no ORM) with Row-Level Security (RLS) and audit logging.

### 3.3 `apps/worker` (`@caredose/worker`)
- **Current State:** Phase 1 stub (`src/main.ts`) logging safety boundaries and running a heartbeat loop without active Redis connections.
- **Phase 2+ Plan:** BullMQ workers backed by Redis for 4 queues:
  - `dose-reminders`
  - `dose-overdue-alerts`
  - `inventory-restock`
  - `report-generation`

### 3.4 `apps/llm-gateway` (`@caredose/llm-gateway`)
- **Framework:** Express + Zod (`src/main.ts`), defaulting to `LLM_GATEWAY_PORT=3002`.
- **Endpoints:**
  - `GET /health` — Service health & safety stub metadata
  - `POST /v1/generate` — Zod-validated (`prompt` max 2000 chars, `context` max 1000 chars) Phase 1 stub response
- **Safety Constraint:** Explicitly prohibited from prescribing medications, diagnosing conditions, recommending doses, or making autonomous clinical decisions.

---

## 4. Shared Packages (`packages/`)

### 4.1 `packages/shared` (`@caredose/shared`)
Built via `tsc -p tsconfig.json` into `./dist/index.js` & `./dist/index.d.ts`:
- `design-tokens.ts` — Warm Clinical Clarity color, typography, spacing, and semantic tokens
- `locales.ts` — Supported locales (`en`, `hi`, `kn`) and `isSupportedLocale`
- `medication-status.ts` — Canonical 8-status vocabulary: `upcoming`, `due`, `overdue`, `administered`, `delayed`, `refused`, `not_given`, `missed`
- `navigation.ts` — Shared portal navigation definitions
- `roles.ts` — `super_admin`, `org_admin`, `nurse_caregiver`, `patient_family`
- `safety.ts` — `PRODUCT_SAFETY_BOUNDARIES` constants

### 4.2 `packages/ui` (`@caredose/ui`)
Reusable **Warm Clinical Clarity** component library (Radix UI + Tailwind CSS):
- **Utilities & Preset:** `cn` (`lib/cn.ts`), `careDoseTailwindPreset` (`tailwind-preset.ts`), CSS variables (`styles/`)
- **22 Components (`src/components/`):**
  - `Badge`, `Button`, `Card` (+ `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`), `Checkbox`, `Dialog`, `Drawer`, `DropdownMenu`, `EmptyState`, `ErrorState`, `FormField`, `IconButton`, `InformationalNotice`, `Input`, `LoadingState`, `PageHeader`, `RadioGroup`, `Select`, `StatusBadge`, `Table`, `Tabs`, `Textarea`, `Tooltip`

### 4.3 `packages/config` (`@caredose/config`)
- `eslint.base.mjs`
- `prettier.config.mjs`
- `tsconfig.base.json`, `tsconfig.nextjs.json`, `tsconfig.node.json`

---

## 5. Design Reference, Documentation & Tests

- **`design-reference/stitch_caredose_healthcare_design_system/`:** Preserved unchanged as visual source of truth (`caredose_design_system.md` + 16 screen `code.html` exports across Auth, Patient/Family, Nurse/Caregiver, Org Admin, and Platform Super Admin).
- **`docs/architecture-phase-1.md`:** Phase 1 scope and Phase 2+ integration roadmap.
- **`docs/stitch-ui-audit.md`:** Detailed audit of the 16 Stitch screens, missing sticker-sheet assets, layout patterns, and remediations (locales, 8-status vocabulary, CSS-variable dark mode, responsive drawers, `>=48px` touch targets, `lucide-react` + `next/font/google`, keyboard accessibility, India context).
- **`tests/` & Workspace Specs:**
  - Unit: `packages/shared/src/shared.spec.ts`, `packages/ui/src/ui.spec.tsx`
  - Integration: `tests/integration/scaffolds.spec.ts`
  - E2E: `tests/e2e/design-system.spec.ts`

---

## 6. Quick Start & Running Locally

1. Ensure `.env` exists (`cp .env.example .env`).
2. Install dependencies: `pnpm install`
3. Build workspace libraries (required before `apps/web` resolves `@caredose/shared` and `@caredose/ui`):
   ```bash
   pnpm --filter @caredose/shared --filter @caredose/ui build
   ```
4. Start the web preview:
   ```bash
   pnpm --filter @caredose/web dev
   ```
5. Open in browser:
   - Home & shell directory: `http://localhost:3000/en`
   - Design system showcase: `http://localhost:3000/en/design-system`
   - Hindi / Kannada: `http://localhost:3000/hi/design-system`, `http://localhost:3000/kn/design-system`
   - Portal shells: `/en/shells/auth`, `/en/shells/family`, `/en/shells/nurse`, `/en/shells/org`, `/en/shells/platform`
