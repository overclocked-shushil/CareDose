# CareDose SLM Handover Integration

> **Non-Clinical Boundary:** CareDose does reminders, administration recordkeeping, inventory, and operational alerts only. The SLM (`Falconsai/medical_summarization`, ~60M params, **English only**) only **shortens** staff-written observation notes. It never prescribes, diagnoses, recommends doses, rates severity, or makes clinical decisions.

---

## 1. Architecture & Data Flow

```text
apps/worker (BullMQ shift-end schedule) ─┐
                                         ├─> apps/api (HandoverModule / SummaryModule)
apps/web (Nurse on-demand / review)     ─┘         │
                                                   ▼
                                         apps/llm-gateway (Express + Zod)
                                           • Service token auth (constant-time)
                                           • Per-org rate limiter + circuit breaker
                                           • Input redaction + language/length gates
                                           • Output safety validators + SHA-256 hash
                                                   │
                                                   ▼
                                         services/slm-inference (FastAPI + PyTorch CPU)
                                           • Loads Falconsai/medical_summarization
                                           • 400-token sentence chunking, beam search (4)
                                           • Semaphore concurrency + 30s timeout
```

**Demo vs. Production Hosting:**
Public Hugging Face Spaces (`SLM_PROVIDER=hf_space`) are **demo-only** and refused when `NODE_ENV=production`. Real resident data must use the self-hosted `services/slm-inference` container bound to loopback (`127.0.0.1:8081`) or a private VPC network.

---

## 2. What the Model Sees vs. Never Sees

- **Model sees:** Only redacted, English, >=30-word free-text observation notes prefixed with `summarize: `.
- **Model never sees:** Resident names, bed numbers, phone numbers, emails, Aadhaar-like 12-digit numbers, long digit runs, or medication administration records (MAR events are attached verbatim from the repository after summarization).
- **Logging:** Neither `services/slm-inference` nor `apps/llm-gateway` logs request bodies or raw note text—only request IDs, character/token lengths, latency, status, and SHA-256 `sourceHash`.

---

## 3. Safety Pipeline & Validator Rules

### Input Gates (`apps/llm-gateway/src/safety/`)
1. **Language check (`isMostlyNonLatin`):** Notes predominantly in Hindi/Kannada/other non-Latin scripts are **not** summarized and return `validated: false, fallbackReason: "unsupported_language"`.
2. **Short-note passthrough:** Notes under 30 words are returned unchanged.
3. **PII redaction (`redactIdentifiers`):** Emails, 12-digit IDs, phone numbers, and 6+ digit runs are replaced with in-memory placeholders before calling the model and restored afterward.

### Output Validators (`validateSummaryOutput`)
If any check fails, the gateway falls back to `{ summary: <original text>, validated: false, fallbackReason }`, and the UI displays `"Original note (summary unavailable)"`:
1. **Length:** Summary must be non-empty and strictly shorter than the source.
2. **Numbers & times:** Every number, time (`14:00`, `5 pm`), and quantity in the summary must appear in the source.
3. **Named entities:** Every capitalized token or medication-like word in the summary must appear in the source (case-insensitive).
4. **Negation:** If the source contains negation/refusal words (`no`, `not`, `never`, `denied`, `refused`, `unable`, `without`), the summary must also contain at least one.
5. **Banned advice:** Rejects `should`, `recommend*`, `advis*`, `prescrib*`, `diagnos*`, `increase`, `decrease`, `stop taking`, `start taking`, `dose of`, `likely has`, `suffering from` unless present in the source.
6. **Repetition:** Rejects repeated 4+ word n-grams.

---

## 4. Failure Modes & Fallbacks

| Failure Mode | Behaviour | UI & Alerting |
| :--- | :--- | :--- |
| `slm-inference` down / timeout | 1 retry with backoff; circuit opens after 5 consecutive failures (30s cooldown) | Shows `"Original note (summary unavailable)"` + informational notice; handover is never blocked; org alert raised |
| Validator rejects output | Falls back to original note with `fallbackReason` | Audits `handover.fallback_used`; nurse still reviews originals |
| Global kill switch (`slm.enabled = false`) or org toggle off | Skips SLM call; returns original notes | Handover workflow continues normally |
| Non-English note (Hindi/Kannada) | Skips SLM call (`unsupported_language`) | Displays original note as-is (never machine-translated) |

---

## 5. Running Locally

1. Start Redis (AOF) and SLM inference:
   ```bash
   docker compose up -d redis slm-inference
   curl http://127.0.0.1:8081/health
   ```
2. Build shared/UI packages and start services:
   ```bash
   pnpm --filter @caredose/shared --filter @caredose/ui build
   pnpm --filter @caredose/llm-gateway dev
   pnpm --filter @caredose/api dev
   pnpm --filter @caredose/worker dev
   pnpm --filter @caredose/web dev
   ```
3. Open `/en/shells/nurse/handover` (or append `?slmDown=1` to test graceful degradation).

---

## 6. Assumptions & Model Limitations

- `Falconsai/medical_summarization` (~60M parameters) is a small, English-only T5 model; no quality/accuracy metrics are claimed beyond structural shortening and deterministic safety-validator enforcement.
- Phase 1 uses in-memory repository adapters seeded with synthetic data (`Resident A`, `Resident B`, `Resident C`) and a dev-only header auth guard (`DevHeaderAuthGuard`).
- No new heavy npm dependencies were added; `@axe-core/playwright` was added to devDependencies for automated accessibility verification in E2E tests.

---

## 7. Phase 2 Checklist (Postgres, Auth & DPDP Act 2023)

- [ ] **PostgreSQL Schema (`pg`, no ORM):**
  - `handover_drafts` (`id`, `organization_id`, `shift_window`, `shift_date`, `status`, `created_at`, `reviewed_by`, `reviewed_at`, `acknowledged_by`, `acknowledged_at`, `published_to_family`, `published_at`)
  - `handover_versions` (append-only version snapshots + `human_edited` flag + `original_ai_summary`)
  - `audit_events` (append-only ledger with `actor_id`, `actor_role`, `organization_id`, `resource_id`, `source_hash`, `timestamp` — zero note text)
- [ ] **Row-Level Security (RLS):** Enforce `organization_id = current_setting('app.organization_id')` on all handover and audit tables.
- [ ] **Supabase Auth:** Replace `DevHeaderAuthGuard` with verified JWT claims (`role`, `organization_id`, `consented_resident_ids`).
- [ ] **DPDP Act 2023 Compliance:**
  - **Purpose limitation:** Observation notes processed solely for shift handover shortening; never used for model training.
  - **Retention:** Define explicit retention/archival windows for handover drafts and audit logs.
  - **Consent for family visibility:** Family portal visibility remains opt-in per organization AND per consented resident, showing only nurse-approved text.
  - **Data residency:** Host `services/slm-inference` in an India region (e.g., `ap-south-1` / Mumbai) or on-premise VPC.
  - **Breach process:** Incident response runbook for unauthorized access or PII exposure.
