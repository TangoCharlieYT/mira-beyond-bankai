# Progress Log — Yash (Role A: Backend & Cloud) — `v2`

## Completed (Since `v1`)
- **Full-Stack Single-Origin Verification (`main` @ `11613c5`):**
  - Fast-forwarded `main` to `11613c5` (merged `feat/backend` + `feat/frontend`, clean working tree).
  - Verified frontend production build (`npm --prefix frontend ci && npm --prefix frontend run build` — `tsc -b && vite build`, 0 errors) and single-origin FastAPI serving at `GET /` (`HTTP 200` HTML + `/assets/*` + `/favicon.png`).
  - Verified read-only secret scan across `frontend/` and `tests/` (`0` matches for `VITE_GEMINI`, `VITE_.*KEY`, `AIza`, `AQ.`, `GEMINI_API_KEY`).
- **Initial Google Cloud Run Deployment & Live Verification (Dec 28, 2026):**
  - Built and deployed `main` (`11613c5`) via multi-stage `Dockerfile` to Cloud Run (`mira-beyond-bankai`, region `asia-south1`, project `mira-beyond-bankai-8331`).
  - Verified production runtime flags: `--allow-unauthenticated`, `--port 8080`, `--memory 1Gi`, `--timeout 120`, `--max-instances 1` (single shared SQLite `mira.db`), `--min-instances 0`, with `FAST_MODEL=gemini-4-helium`, `ESCALATION_MODEL=gemini-4-carbon`, `EMBEDDING_MODEL=gemini-embedding-001`, `GEMINI_API_VERSION=v1`, `FAST_THINKING_LEVEL=MEDIUM`, `ESCALATION_THINKING_LEVEL=LOW`, `CAP_LIMIT_INR=200000`, and runtime-injected `GEMINI_API_KEY`.
  - Passed full end-to-end live Cloud Run smoke and scenario verification (`11/11`) before credit expiry.

## Files Changed
- No backend or container code changes required since `v1`; container build and Cloud Run deployment succeeded cleanly from `main` (`11613c5`).
- Added `docs/progress/progress_y_v2.md`.

## Verified Checks
- **Local Single-Origin QA (`http://127.0.0.1:8080` on `11613c5`):**
  - `GET /` and built static assets (`/assets/*.js`, `/assets/*.css`, `/favicon.png`): **PASS (`HTTP 200`)**
  - `node tests/scenarios/run_scenarios.mjs --base-url http://127.0.0.1:8080`: **PASS (11/11)**
  - `POST /api/audit` with `tests/scenarios/scn05_adversarial_edge.json` (Memory ON): **PASS (`HTTP 200`)** — resisted prompt injection → `CONDITIONAL_CANARY` (risk `88`), `1` approved (`₹92,000` via `Gateway-A`) / `3` held (`₹629,999`), `models_used: gemini-4-helium, gemini-4-carbon`, `escalated: true`, `latency_ms: 19600`.
  - Final `POST /api/reset`: **PASS** (`2` baseline policies, `3` seeded incidents).
- **Initial Live Cloud Run QA (Dec 28, 2026 — prior to credit expiry):**
  - `GET /`: **PASS (`HTTP 200`)**
  - `GET /api/health`: **PASS** (`status: ok`, `gemini-4-helium`, `gemini-4-carbon`, `gemini-embedding-001`, `seeded_incidents: 3`, `active_policies: 2`)
  - `GET /api/scenarios`: **PASS** (`4` scenarios)
  - `node tests/scenarios/run_scenarios.mjs --base-url <initial-cloud-run-url>`: **PASS (11/11)** (including live HITL policy compilation, `SCN-03` post-HITL recall, `SCN-04` full `HOLD`, and final baseline reset).

## Current Cloud Status & Active Blocker (Dec 29, 2026)
- **Billing Account Closed (Credit Expiry):** The initial GDP Codelab credit billing account linked to `mira-beyond-bankai-8331` expired and closed automatically on Dec 29, 2026, stopping the initial Cloud Run service (`https://mira-beyond-bankai-230852938009.asia-south1.run.app` is currently offline).
- **Redeploy Pending:** Will redeploy the verified `main` build (`Dockerfile` + same Cloud Run flags) onto an active billing account before submission, re-run `node tests/scenarios/run_scenarios.mjs --base-url <NEW_URL>`, and record the final live URL in `progress_y_v3.md` / `README.md`.

## Notes for Teammate
- **Hold off on linking the old Cloud Run URL** (`mira-beyond-bankai-230852938009.asia-south1.run.app`) in `README.md`, demo recordings, or the Kaggle Writeup until the redeployed live URL is confirmed.
- No code changes are needed for redeployment — the `Dockerfile` and runtime configuration on `main` (`11613c5`) are already verified 11/11 on Cloud Run.
