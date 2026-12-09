# CareDose — Presentation Demo Runbook & Safety Net

> **Demo Date:** December 10, 2026 (`Asia/Kolkata` IST)
> **Safe Demo Mode:** `apps/llm-gateway` runs with `SLM_PROVIDER=stub` (deterministic extractive mock summarizer passing all 6 safety validators in ~3 ms) while `services/slm-inference` remains warm on `:8081`.
> **Non-Clinical Boundary:** CareDose performs reminders, administration recordkeeping, inventory tracking, operational alerts, and staff-note shortening only.

---

## 1. Exact Start Commands (In Order)

### Prerequisite Infrastructure
1. **Redis (`127.0.0.1:6379`)** — verify running:
   ```bash
   redis-cli -h 127.0.0.1 -p 6379 ping
   # Expected: PONG (if stopped: docker compose up -d redis)
   ```

### Services (Run each in a separate terminal from repo root)

2. **SLM Inference Service (`127.0.0.1:8081`)** *(optional when `SLM_PROVIDER=stub`, recommended to keep warm)*:
   ```bash
   cd services/slm-inference && ./.venv/bin/uvicorn app:app --host 127.0.0.1 --port 8081
   ```

3. **Isolated LLM Gateway (`127.0.0.1:4020`)** *(Demo Mock Mode)*:
   ```bash
   SLM_PROVIDER=stub pnpm --filter @caredose/llm-gateway dev
   ```
   *(For live T5 model inference instead of mock: omit `SLM_PROVIDER=stub` or set `SLM_PROVIDER=inference`.)*

4. **NestJS API Server (`http://localhost:3001/api`)**:
   ```bash
   NODE_EXTRA_CA_CERTS=/etc/ssl/cert.pem pnpm --filter @caredose/api dev
   ```

5. **BullMQ Worker (`apps/worker`)**:
   ```bash
   pnpm --filter @caredose/worker start
   ```

6. **Next.js Web App (`http://localhost:3002`)**:
   ```bash
   cd apps/web && NODE_EXTRA_CA_CERTS=/etc/ssl/cert.pem pnpm exec next dev -p 3002
   ```

---

## 2. One-Command Pre-Demo Health Check

Run this before going on stage to confirm every service is up:

```bash
curl -sf http://127.0.0.1:3001/api/health && echo "" && \
curl -sf http://127.0.0.1:4020/health && echo "" && \
curl -sf http://127.0.0.1:8081/health && echo "" && \
curl -sf -o /dev/null -w "web_status:%{http_code}\n" http://localhost:3002/en/shells/auth && \
redis-cli -h 127.0.0.1 -p 6379 ping
```

Expected:
- API (`3001`): `"status":"ok"`
- LLM Gateway (`4020`): `"status":"ok","provider":"stub","circuitState":"closed"`
- SLM Inference (`8081`): `"status":"ok","loaded":true`
- Web (`3002`): `web_status:200`
- Redis (`6379`): `PONG`

---

## 3. Required Environment Values (Names & Non-Secret Values)

- **`apps/web/.env.local`**:
  - `NEXT_PUBLIC_APP_NAME=CareDose`
  - `NEXT_PUBLIC_API_BASE_URL=http://localhost:3001` *(always open `http://localhost:3002`, matching CORS)*
  - `NEXT_PUBLIC_DEFAULT_TIMEZONE=Asia/Kolkata`
  - `NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY` *(real Supabase project values)*
- **`apps/api/.env`**:
  - `API_PORT=3001`
  - `NODE_ENV=development`
  - `LLM_GATEWAY_URL=http://127.0.0.1:4020`
  - `LLM_GATEWAY_SERVICE_TOKEN` *(must match gateway process env or default `dev-gateway-token`)*
  - `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
  - `TWILIO_ENABLED=true`, `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_MESSAGING_SERVICE_SID` *(set to `TWILIO_ENABLED=false` for offline-safe demo skip)*

---

## 4. Demo Credentials (DEMO ONLY)

**Primary Demo Facility:** `Saanthvana Seva Old Age Home and Rehabilitation Centre`  
**Demo Resident Health ID:** `CD-Q2EE-GNMA-21VR` (masked in Nurse/UI as `CD-****-****-21VR`, Suresh Kulkarni, Room 101 · Bed A)  
**Login URL:** `http://localhost:3002/en/shells/auth`

| Role | Name | Login ID | Password *(Demo Only)* | Notes |
|---|---|---|---|---|
| **Super Admin** | Harshit | `SAD-WHBHX2X8` | *(presenter's existing Super Admin password)* | Platform console, Orgs, Org Admins, Config, Monitoring, OTP Test |
| **Organization Admin** | Ananya Deshmukh | `ADM-EY9KYY8E` | `CareDoseDemo#2026` | Pre-verified past first-login change; manages Saanthvana Seva org |
| **Nurse / Caregiver** | Meera Nair | `NUR-KXW6CVJ5` | `CareDoseNurse#2026` | Assigned to `CD-Q2EE-GNMA-21VR`; Morning Shift active (`07:00 – 14:00 IST`) |
| **Patient / Family** | Suresh Kulkarni | `PAT-62HVC6CX` | `CareDosePatient#2026` | Linked via active self-consent to `CD-Q2EE-GNMA-21VR` |

*(Optional: Use a freshly provisioned `ADM-`/`NUR-`/`PAT-` during the demo to show the mandatory First-Login Temporary Password Change flow live.)*

---

## 5. Click-by-Click Demo Script (5 Roles)

1. **Super Admin (`SAD-WHBHX2X8`) → `/en/shells/platform`**
   - Show Organizations directory (`Saanthvana Seva Old Age Home and Rehabilitation Centre`).
   - Open **Organization Admins** (`/shells/platform/admins`) → optionally click **Create Admin** to show `ADM-XXXXXXXX` + one-time temporary password generation.
   - Open **Monitoring** (`/shells/platform/monitoring`) → show SLM Gateway status (`circuitState: closed`), aggregate counts (no resident note text!), and **OTP Delivery Test** card.
   - Open **Config** (`/shells/platform/config`) → point out global `slm_enabled` kill switch.
   - Sign out.

2. **Org Admin (`ADM-EY9KYY8E` / `CareDoseDemo#2026`) → `/en/shells/org`**
   - Show facility overview (`Saanthvana Seva Old Age Home and Rehabilitation Centre`).
   - Open **Patients / Residents** (`/shells/org/patients`) → show `Suresh Kulkarni` with Health ID `CD-Q2EE-GNMA-21VR` and assigned nurse `Meera Nair`.
   - Open **Medication Schedules** (`/shells/org/medications`) → view active IST windows (`Metformin 500mg` 08:00–09:00 IST, `Amlodipine 5mg` 20:00–21:00 IST), demo **Edit** (requires auditable correction reason), and highlight **Trigger Demo SMS Alert**.
   - Open **Audit / Alerts** to show compliance logs (no PII/passwords).
   - Sign out.

3. **Nurse (`NUR-KXW6CVJ5` / `CareDoseNurse#2026`) → `/en/shells/nurse`**
   - Show **MAR Schedule** (`/shells/nurse`) and click **Record** on a dose → show outcome options (`Administered`, `Refused`, `Delayed`, `Not Given`) + factual observation note textarea.
   - Open **Residents** (`/shells/nurse/residents`) → highlight **Health IDs Masked (`CD-****-****-21VR`)** and dynamic counts.
   - Open **Shift Overview** (`/shells/nurse/shift`) & **Alerts** (`/shells/nurse/alerts`).
   - Open **Handover** (`/shells/nurse/handover`):
     1. Click **Generate now** → shows `draft` status, **AI-generated summary** badge, neutral **Keywords for attention**, and `"Original observations"` panel.
     2. Point out **Mark reviewed** is **disabled** until original notes are expanded.
     3. Expand original observations → optionally click **Edit** to demonstrate `humanEdited=true` & append-only version history.
     4. Click **Mark reviewed** (confirm dialog) → transitions to `reviewed`.
     5. Click **Acknowledge** (confirm dialog) → transitions to `acknowledged`.
     6. Show Print layout via browser Print Preview (`@media print`).
   - Sign out.

4. **Patient / Family (`PAT-62HVC6CX` / `CareDosePatient#2026`) → `/en/shells/family`**
   - Show read-only **Medication Schedule** + **Recorded Vitals (Staff Log)** (`98.4 °F`, `126/78 mmHg`).
   - Open **Administration History** (`/shells/family/history`) → show append-only MAR events.
   - Open **Care Updates** (`/shells/family/updates`) → show `Morning Walk & Breakfast Completed`.
   - Open **Notifications** (`/shells/family/notifications`) → toggle one notification read / click **Mark all read**.

5. **Multilingual & Accessibility Finale**
   - In header, switch language: **English → Hindi (`hi`) → Kannada (`kn`)** and toggle **Light / Dark theme**.

---

## 6. Quick Troubleshooting Table

| Symptom | Cause | Immediate Fix |
|---|---|---|
| Browser sign-in hangs or CORS error | Opened `http://127.0.0.1:3002` instead of `localhost:3002` | Open `http://localhost:3002/en/shells/auth` (or set `CORS_ORIGIN=http://localhost:3002,http://127.0.0.1:3002` in `apps/api/.env` and restart API). |
| `UNABLE_TO_GET_ISSUER_CERT_LOCALLY` / Supabase fetch fails | Missing macOS root CA env var | Ensure `NODE_EXTRA_CA_CERTS=/etc/ssl/cert.pem` is exported before starting `api` and `web`. |
| Handover shows *"Original note (summary unavailable)"* | `apps/llm-gateway` stopped or global `slm_enabled` toggled off | Start `SLM_PROVIDER=stub pnpm --filter @caredose/llm-gateway dev` and ensure `slm.enabled` is ON in `/shells/platform/config`. |
| Redis connection error in worker | Redis container stopped | Run `docker compose up -d redis` and verify `redis-cli -h 127.0.0.1 -p 6379 ping` returns `PONG`. |
| OTP test returns SMS provider error | Trial Twilio / Supabase SMS balance or unverified number on trial account | Verify `TWILIO_ENABLED=true` and Twilio verified number, or demonstrate OTP cooldown/format validation and Twilio Demo SMS fallback behavior. |
| Next.js dev server `Cannot find module './vendor-chunks/...'` | `pnpm build` ran while `next dev` was running (shared `.next`) | Stop `next dev`, run `rm -rf apps/web/.next`, restart `next dev -p 3002`. |
