# CareDose

Multi-tenant medication management platform for old-age homes and NGOs in India.

> **Phase 1: Project Setup and Design System Foundation**
> CareDose is for medication reminders, administration recordkeeping, inventory tracking, and operational alerts only. It does not prescribe medicines, diagnose conditions, or make clinical decisions.

## Monorepo Structure

```text
caredose/
├── apps/
│   ├── web/          # Next.js App Router + Tailwind + next-intl (en, hi, kn)
│   ├── api/          # NestJS modular monolith API scaffold (/api/health)
│   ├── worker/       # NestJS + BullMQ background worker scaffold
│   └── llm-gateway/  # Express + Zod isolated LLM gateway stub
├── packages/
│   ├── shared/       # Shared types, roles, locales, 8 medication statuses, tokens
│   ├── ui/           # Reusable Warm Clinical Clarity components (shadcn/ui + Radix)
│   └── config/       # Shared ESLint, Prettier, and TypeScript configs
├── design-reference/ # Original Stitch design exports (preserved unchanged)
├── docs/             # UI audit and Phase 1 architecture notes
└── tests/            # Integration and Playwright E2E test suites
```

## Quick Start

1. Copy `.env.example` to `.env` (no Supabase credentials are required for Phase 1):
   ```bash
   cp .env.example .env
   ```
2. Install dependencies:
   ```bash
   pnpm install
   ```
3. (Optional) Start local Redis for queue infrastructure verification:
   ```bash
   docker compose up -d redis
   ```
4. Start the web preview:
   ```bash
   pnpm --filter @caredose/web dev
   ```
5. Open:
   - Home & shell directory: `http://localhost:3000/en`
   - Design system showcase: `http://localhost:3000/en/design-system`
   - Hindi / Kannada previews: `http://localhost:3000/hi/design-system`, `http://localhost:3000/kn/design-system`
   - Portal shells: `/en/shells/auth`, `/en/shells/family`, `/en/shells/nurse`, `/en/shells/org`, `/en/shells/platform`

## Verification Commands

- Typecheck: `pnpm -r typecheck`
- Lint: `pnpm -r lint`
- Format check: `pnpm format:check`
- Unit tests: `pnpm -r test`
- Integration tests: `pnpm test:integration`
- E2E tests (with web server running): `pnpm test:e2e`
