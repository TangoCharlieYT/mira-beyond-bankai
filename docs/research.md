# MIRA — Research & System Context

## 1. Core Product & Safety Boundary
- **Name:** MIRA (Memory-Informed Risk Arbiter) — *"The Memory Before Money Moves"*.
- **Track:** Finance | **Team:** Beyond Bankai — Yash Thakare (Role A: Backend & Cloud) & Dhruv Bhola (Role B: Frontend & QA).
- **Compliance Rule:** Pre-execution decision-support prototype on synthetic data. **MIRA advises; it never moves money**, holds no live credentials, and processes zero real PII or funds.

## 2. Problem & Hero Scenario (`SCN-01`)
- **Batch:** `BATCH-2026-1228-01` — 12 merchant payouts totaling **₹18.4 lakh (`1840000`)** via `Gateway-B`.
- **Static Checks:** All 12 pass KYC (`all_kyc_verified: true`) and sit below the **₹2,00,000** cap (`all_under_cap: true`).
- **Historical Signals (Memory Recall):**
  - `INC-090` (`Day -90`, `HIGH`): Gateway-B retry/idempotency bug issuing duplicate settlements.
  - `INC-019` (`Day -19`, `HIGH`): 4 merchants (`M-109`, `M-110`, `M-111`, `M-112`) migrated to shared aggregator `AGG-SHARED-09` within 48 hours.
  - `INC-001` (`Day -1`, `CRITICAL`): 14 sub-₹10 micro-reversal probes hit `AGG-SHARED-09` via `Gateway-B`.
- **Comparison Outcome:**
  - **Memory OFF (Stateless Baseline):** Approves all 12 blindly (`recalled_evidence: []`, `persona_audit: null`, `held_count: 0`, `hitl_required: false`, `telemetry.escalated: false`).
  - **Memory ON (MIRA Engine):** `CONDITIONAL_CANARY` — releases **8 clean merchants (`₹12.2L`, 67%)** via `Gateway-A` and holds **4 linked merchants (`₹6.2L`, 33%)** for Risk Officer review.
- **Real-World Anchor:** Knight Capital (2012, SEC Release No. 34-70694, Oct 2013) — forgotten deployment code cost over $460M in ~45 minutes.

## 3. Repository Structure & Strict Ownership (Zero Merge Conflicts)
- **Role A (Yash):** `backend/`, `Dockerfile`, `.dockerignore`, and `docs/progress/progress_y_v*.md`
- **Role B (Dhruv):** `frontend/`, `tests/scenarios/`, and `docs/progress/progress_d_v*.md`
- **Shared (Never edit silently):** `AGENTS.md`, `contracts/api_contract.md`, `contracts/scenarios_spec.md`, `README.md`, `.env.example`, `.gitignore`, `LICENSE`, `docs/research.md`, `docs/plan.md`, `docs/skills.md`

## 4. Locked API Conventions (`contracts/api_contract.md`)
- **Naming:** `snake_case` across all JSON requests and responses.
- **Currency:** Plain numeric INR (`amount_inr`); `₹` / Lakh formatting lives strictly in `frontend/`.
- **Base URL:** Relative `/api/...` (Vite proxies `/api` to `http://localhost:8000` in local dev; FastAPI serves `frontend/dist` on port `8080` in Cloud Run).
- **Auth:** None (zero-login demo UI).
- **Enums:**
  - `verdict`: `"APPROVE"` | `"CONDITIONAL_CANARY"` | `"HOLD"`
  - `override_action`: `"DENY_AND_ENFORCE"` | `"APPROVE_OVERRIDE"`
  - `evidence_type`: `"incident"` | `"policy"`
  - `policy_origin`: `"seeded"` | `"hitl_compiled"`
  - `severity`: `"LOW"` | `"MEDIUM"` | `"HIGH"` | `"CRITICAL"`