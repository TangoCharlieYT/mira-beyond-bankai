# Progress Log — Dhruv (Role B: Frontend & QA) — `v1`

## Completed
- **Project Setup & API Layer:**
  - Scaffolded React 19 + Vite 6 + Tailwind CSS v4 + TypeScript (strict mode + `noUncheckedIndexedAccess`).
  - Configured `frontend/vite.config.ts` to proxy `/api` → `http://localhost:8000` and build to `frontend/dist`.
  - Built `frontend/src/api.ts` using relative `/api/...` paths and strict TypeScript types matching `contracts/api_contract.md` 1-for-1 (`snake_case`, numeric `amount_inr`, nullable `persona_audit`, all enums, zero `any`).
  - Built `frontend/src/format.ts` for INR compact Lakh/Crore (`₹18.4L`) & exact Indian grouping (`₹1,55,000`), percentage share, latency, timestamp, and semantic verdict/severity styles.
- **Dashboard UI (Light Editorial Fintech Design System):**
  - Canvas `#F8F9FA`, crisp white cards, subtle slate borders, `Inter` + `JetBrains Mono` for IDs/telemetry, semantic accents only (Emerald = Approve, Amber = Conditional Canary, Crimson = Hold). Zero-login landing.
  - `Header.tsx`: MIRA branding, live API health indicator from `GET /api/health`, seeded counts, and 1-click **Reset Demo** (`POST /api/reset`).
  - `ScenarioBar.tsx`: Dynamically populated from `GET /api/scenarios` (no hardcoded merchant payloads), safe **Memory OFF / ON** state-only toggle, explicit **Run Audit** CTA, per-scenario pinned **Baseline (Memory OFF)** chip, and a collapsible **Custom JSON** `PayoutBatch` payload editor with strict pre-submit JSON & schema validation, **Format**, and **Reset to Scenario** controls.
  - `BatchOverviewCard.tsx`: Verdict banner, risk score bar, static checks strip, **Live flip** comparison badge when baseline exists, and pre-run batch table preview from scenario payloads.
  - `EvidenceAndPersonaPanel.tsx`: Clean collapsed *"Single stateless check executed — Memory OFF"* state when `persona_audit === null`; full Recalled Memory Evidence timeline, Dual-Persona Audit cards (**Risk Auditor** vs **Payments Ops**), and **Arbiter Synthesis** with clickable evidence citation highlighting when `Memory ON`.
  - `SplitDecisionPanel.tsx`: Stacked proportional bar and side-by-side Approved vs Held merchant split tables (`8 Approved` vs `4 Held`) with graceful empty states for 0-held and 0-approved runs.
  - `HitlActionBar.tsx`: 1-line rationale input, `signed_by` (default `Risk Officer`), **Deny & Enforce** and **Approve** buttons wired to `POST /api/override` with in-flight disable guard, inline policy-compilation confirmation, and automatic policy registry refresh.
  - `PolicyRegistry.tsx`: Wired to `GET /api/policies` (newest first) with `seeded` vs `hitl_compiled` badges, metadata row, and manual refresh.
  - `TelemetryFooter.tsx`: Active models from `GET /api/health`, latency/token telemetry from `/api/audit` and `/api/override`, and exact compliance notice: *"MIRA advises; it never moves money. Advisory prototype running on synthetic data — zero real funds or PII."*
- **QA & Scenario Verification:**
  - Added zero-dependency Node smoke test script `tests/scenarios/run_scenarios.mjs` covering all 6 endpoints and `SCN-01`..`SCN-04`.
  - Added manual QA & judge-demo checklist `tests/scenarios/checklist.md`.

## Files Changed
- `frontend/package.json`
- `frontend/package-lock.json`
- `frontend/tsconfig.json`
- `frontend/tsconfig.node.json`
- `frontend/vite.config.ts`
- `frontend/index.html`
- `frontend/src/index.css`
- `frontend/src/main.tsx`
- `frontend/src/api.ts`
- `frontend/src/format.ts`
- `frontend/src/App.tsx`
- `frontend/src/components/Header.tsx`
- `frontend/src/components/ScenarioBar.tsx`
- `frontend/src/components/BatchOverviewCard.tsx`
- `frontend/src/components/EvidenceAndPersonaPanel.tsx`
- `frontend/src/components/SplitDecisionPanel.tsx`
- `frontend/src/components/HitlActionBar.tsx`
- `frontend/src/components/PolicyRegistry.tsx`
- `frontend/src/components/TelemetryFooter.tsx`
- `tests/scenarios/run_scenarios.mjs`
- `tests/scenarios/checklist.md`
- `docs/progress/progress_d_v1.md`

## Verified Checks
- `npm --prefix frontend install` — passed (`83 packages`, `0 vulnerabilities`).
- `npm --prefix frontend run build` (`tsc -b && vite build`) — passed with 0 TypeScript or build errors (`dist/index.html` 0.83 kB, `index-BdKALeaP.css` 28.03 kB, `index-BW6lEVF6.js` 285.84 kB, built in `942ms`).
- `node --check tests/scenarios/run_scenarios.mjs` — passed.

## Blockers / Notes for Yash (Role A)
- No `progress_y_v*.md` present yet and `backend/` is still empty, so live end-to-end API testing has not been run yet.
- Once backend is up on port `8000` (or `8080` serving `frontend/dist`), run:
  ```bash
  node tests/scenarios/run_scenarios.mjs
  ```
- Please ensure `GET /api/policies` returns policies **newest first** so newly compiled HITL policies appear at index `0` in `PolicyRegistry`.
- Ensure `Memory OFF` responses strictly follow the contract defaults (`recalled_evidence: []`, `persona_audit: null`, `held_count: 0`, `held_total_inr: 0`, `held_merchants: []`, `hitl_required: false`, `telemetry.escalated: false`).
- Note: `frontend/node_modules/` and `frontend/dist/` are generated locally; confirm `.gitignore` covers them if not already listed.
