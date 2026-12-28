# MIRA — Workspace Agent Rules (`AGENTS.md`)

**Project:** MIRA (Memory-Informed Risk Arbiter) — Gemini 4 Sprints Hackathon (Finance Track)  
**Team:** Beyond Bankai — Role A (Yash / Mr. Y: Backend & Cloud) | Role B (Dhruv / Mr. D: Frontend & QA)  
**Locked Contract:** @[API Contract](contracts/api_contract.md)

---

## 1. Strict Folder Boundaries (Zero Merge Conflicts)
* **Role A (Backend / AI / Cloud) agents** may ONLY create or edit files inside:
  * `backend/`
  * `Dockerfile`, `.dockerignore`
* **Role B (Frontend / UX / QA) agents** may ONLY create or edit files inside:
  * `frontend/`
  * `tests/scenarios/`
* **Shared files** (`AGENTS.md`, `contracts/api_contract.md`, `README.md`, `.env.example`, `.gitignore`) must NEVER be modified silently by an agent. If a JSON field must change, stop and ask the user to update `contracts/api_contract.md` first.
* Never modify files belonging to the other role, even if a quick fix looks convenient.

---

## 2. Non-Negotiable Technical Rules

### Backend (`backend/` — Role A)
* **SDK:** Use ONLY the official `google-genai` Python SDK (`from google import genai`). Never import the deprecated `google-generativeai` package.
* **Model Routing:** Never hardcode Gemini model strings in Python logic. Always read `FAST_MODEL`, `ESCALATION_MODEL`, and `EMBEDDING_MODEL` from environment variables via `backend/config.py`.
* **Real AI Only:** After the initial Minute-25 contract stub is replaced, every `/api/audit` and `/api/override` call must execute real Gemini API calls—no hardcoded fake verdicts or simulated latency.
* **Structured Output Guard:** Request JSON matching flat Pydantic v2 schemas (`model_json_schema()`) and validate responses with `model_validate_json()`. Verify that every `cited_evidence_ids` entry exists in the actually retrieved SQLite evidence set (strip hallucinated IDs).
* **Hybrid Memory:** Always run deterministic SQL pre-filtering (gateway, merchant, shared aggregator) and static checks (KYC verified, `< ₹2,00,000` cap) BEFORE cosine-similarity lookup over `gemini-embedding-001` vectors.
* **Parallel Personas:** In `Memory ON` mode, run Risk Auditor and Payments Ops concurrently (`asyncio.gather`) on `FAST_MODEL`, and escalate to `ESCALATION_MODEL` as Final Arbiter when shared-aggregator collisions >= 2, compound multi-day incidents exist, or personas conflict.
* **Zero CORS / Single Origin:** FastAPI serves built React static assets from `frontend/dist` at `/` and exposes all endpoints under `/api/*` on port `8080`.
* **Contract Compliance:** Every endpoint and JSON key (including `Memory OFF` defaults: `recalled_evidence: []`, `persona_audit: null`) must match `contracts/api_contract.md` 1-for-1.

### Frontend (`frontend/` — Role B)
* **Zero Login Wall:** Judges must land directly on the interactive risk dashboard with zero auth screen or onboarding modal.
* **Visual System:** Clean, light editorial fintech UI—canvas `#F8F9FA`, crisp white cards with subtle slate borders, `Inter` + monospace for IDs/telemetry, semantic accents only: Emerald (Approve/Clean), Amber (Conditional Canary/Warning), Crimson (Hold/Risk). Avoid dark neon/cyberpunk styling.
* **Safe Toggle UX:** Flipping the `Memory OFF / ON` switch updates UI state only; API calls fire only when clicking **Run Audit** (prevents accidental double-firing). Pin the `Memory OFF` result as a compact baseline chip so judges see the live flip when `Memory ON` runs.
* **Compliance Footer:** Always render a subtle footer line: *"MIRA advises; it never moves money. Advisory prototype running on synthetic data — zero real funds or PII."*
* **Local Dev Proxy:** Configure Vite to proxy `/api` to `http://localhost:8000` so `src/api.ts` always uses relative `/api/...` paths (matching Cloud Run).

---

## 3. Git & Safety Guardrails
* Never commit `.env`, API keys, or local `.db` / `.sqlite3` files.
* Never run `git push`, `git reset --hard`, or branch merges automatically—leave Git commits and pushes to the human developer.
* Keep code lean, readable, and modular; do not add unrequested frameworks, Redis/Postgres dependencies, or authentication layers.
