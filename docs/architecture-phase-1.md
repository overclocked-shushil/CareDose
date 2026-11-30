# CareDose — Phase 1 Architecture & Future Integration Points

## Scope of Phase 1

Phase 1 establishes the TypeScript-first monorepo, **Warm Clinical Clarity** design system, reusable component library (`@caredose/ui`), localization (`en`, `hi`, `kn` with `Asia/Kolkata` timezone formatting), and structural portal shells without business workflows.

## Future Integration Points (Phase 2+)

1. **Authentication & Authorization (`apps/web`, `apps/api`)**

   - Supabase Auth integration with role-based access control for `super_admin`, `org_admin`, `nurse_caregiver`, and `patient_family` (read-only).
   - Replace `/shells/*` preview routes with authenticated portal route groups enforcing server-side role guards.

2. **Database & Tenant Isolation (`apps/api`)**

   - Supabase PostgreSQL accessed via `pg` + parameterized SQL (no ORM).
   - Tenant-scoped Row-Level Security (RLS) policies and audit logging.

3. **Medication Scheduling & Administration (`apps/api`, `apps/worker`)**

   - BullMQ queues (`dose-reminders`, `dose-overdue-alerts`, `inventory-restock`, `report-generation`) backed by Redis (`docker-compose.yml`).
   - Canonical 8-status transitions (`upcoming`, `due`, `overdue`, `administered`, `delayed`, `refused`, `not_given`, `missed`).

4. **LLM Gateway (`apps/llm-gateway`)**
   - Isolated Express + Zod boundary for future operational summaries and multilingual translation assistance.
   - Strictly prohibited from prescribing, diagnosing, recommending doses, or inferring medication instructions from vitals or symptoms.
