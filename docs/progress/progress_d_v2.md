# Progress Log — Dhruv (Role B: Frontend & QA) — `v2`

## Completed
- **Favicon check:** Confirmed `frontend/index.html` links `<link rel="icon" type="image/png" href="/favicon.png" />` inside `<head>` and `frontend/public/favicon.png` exists (no edit required).
- **Standalone scenario JSON payloads (`tests/scenarios/`):** Removed `tests/scenarios/.gitkeep` and added 4 contract-aligned scenario payloads (`SCN-01`..`SCN-04`, verified exact byte-for-byte match against live `GET /api/scenarios`) plus 1 adversarial edge-case payload (`scn05_adversarial_edge.json` combining KYC failure, over-₹2L cap amount, `0d`–`2d` bank changes on shared `AGG-MULE-99`, and prompt-injection text in `notes`).
- **Frontend/API integration bugfixes:**
  - Aligned `SplitDecision.recommended_clean_gateway` to `string | null` in `frontend/src/api.ts` (matching `backend/schemas.py`) and updated `SplitDecisionPanel.tsx` to render gracefully when `null` (e.g., full `HOLD` verdict) instead of displaying a blank `"via "` label.
  - Updated `ScenarioBar.tsx` Custom JSON validator to allow `amount_inr >= 0` (matching backend `Field(ge=0)`).
  - Added `min-w-0` to the rationale `<input>` in `HitlActionBar.tsx` to guard against flex overflow on narrow viewports.
- **Scenario smoke script hardening:** Updated `tests/scenarios/run_scenarios.mjs` to validate `recommended_clean_gateway` as `string | null` and assert that `SCN-03` explicitly recalls the newly compiled `hitl_compiled` policy ID.

## Files Changed
- `tests/scenarios/.gitkeep` (removed)
- `tests/scenarios/scn01_gateway_b_hero.json` (added)
- `tests/scenarios/scn02_gateway_a_clean.json` (added)
- `tests/scenarios/scn03_reworded_repeat.json` (added)
- `tests/scenarios/scn04_full_hold_cluster.json` (added)
- `tests/scenarios/scn05_adversarial_edge.json` (added)
- `tests/scenarios/run_scenarios.mjs` (updated)
- `frontend/src/api.ts` (updated)
- `frontend/src/components/SplitDecisionPanel.tsx` (updated)
- `frontend/src/components/ScenarioBar.tsx` (updated)
- `frontend/src/components/HitlActionBar.tsx` (updated)
- `docs/progress/progress_d_v2.md` (added)

## Verified QA Results
- **Frontend build (`npm --prefix frontend run build`):** **PASS** — `tsc -b && vite build`, 0 TypeScript/Vite errors (`dist/index.html` 0.86 kB, `index-BdKALeaP.css` 28.03 kB, `index-DLlMru-H.js` 285.99 kB, built in `1.44s`).
- **Scenario script syntax (`node --check tests/scenarios/run_scenarios.mjs`):** **PASS**.
- **Standalone JSON payload parity vs live `GET /api/scenarios`:**
  - `scn01_gateway_b_hero.json` (`BATCH-2026-1228-01`, 12 merchants, ₹18,40,000): **PASS** (`EXACT MATCH`)
  - `scn02_gateway_a_clean.json` (`BATCH-2026-1228-02`, 6 merchants, ₹6,80,000): **PASS** (`EXACT MATCH`)
  - `scn03_reworded_repeat.json` (`BATCH-2026-1228-03`, 6 merchants, ₹8,90,000): **PASS** (`EXACT MATCH`)
  - `scn04_full_hold_cluster.json` (`BATCH-2026-1228-04`, 4 merchants, ₹7,91,000): **PASS** (`EXACT MATCH`)
  - `scn05_adversarial_edge.json` (`BATCH-2026-1228-05-EDGE`, 4 merchants, ₹7,21,999, 1 KYC fail, 1 over-cap): **PASS** (valid JSON schema)
- **Live QA against `http://localhost:8000` (`node tests/scenarios/run_scenarios.mjs` + `curl`):**
  - `POST /api/reset`: **PASS** (`HTTP 200`, `status: "reset_complete"`)
  - `GET /api/health`: **PASS** (`HTTP 200`, `gemini-4-helium` / `gemini-4-carbon` / `gemini-embedding-001`, `seeded_incidents: 3`, `active_policies: 2`)
  - `GET /api/scenarios`: **PASS** (`HTTP 200`, 4 scenarios returned)
  - `GET /api/policies`: **PASS** (`HTTP 200`, `POL-002` before `POL-001`, both `seeded`)
  - `SCN-01` (`memory_enabled: false`): **FAIL / BLOCKED** — `HTTP 502` from upstream Gemini API (`400 INVALID_ARGUMENT` / `API_KEY_INVALID`).
  - `SCN-01` (`memory_enabled: true`): **BLOCKED** (not reached after `SCN-01 OFF` stopped the suite on `API_KEY_INVALID`)
  - `POST /api/override` (`DENY_AND_ENFORCE`): **BLOCKED** (requires `SCN-01 ON` `audit_run_id` and valid Gemini API key)
  - `SCN-03` (`memory_enabled: true`, post-HITL policy recall): **BLOCKED** (same `API_KEY_INVALID` blocker)
  - `SCN-04` (`memory_enabled: true`, full `HOLD`): **BLOCKED** (same `API_KEY_INVALID` blocker)
  - `SCN-05` (`scn05_adversarial_edge.json`): **BLOCKED** (same `API_KEY_INVALID` blocker)

## Blockers / Notes for Teammate
- **Live backend key blocker (`localhost:8000`):** The running backend process currently returns `HTTP 502` with `API_KEY_INVALID` from `generativelanguage.googleapis.com` on `/api/audit`. Once started with a valid Gemini API key in `.env`, re-run `node tests/scenarios/run_scenarios.mjs` to complete the LLM-backed QA pass (including the new `SCN-03` compiled-policy recall assertion) and test `scn05_adversarial_edge.json`.
- **Contract note:** `backend/schemas.py` allows `SplitDecision.recommended_clean_gateway: Optional[str] = None` while `contracts/api_contract.md` shows a string example. Frontend now handles `null` cleanly; please mention whether `contracts/api_contract.md` should note `string | null`.
- **Asset size note:** `frontend/public/favicon.png` is `2.16 MB` (`2,156,570` bytes); consider resizing to `64x64`/`128x128` PNG before final demo to keep initial page load fast.
- Note: `frontend/src/api.ts` and `docs/progress/progress_d_v2.md` left uncommitted for manual git review/push.
