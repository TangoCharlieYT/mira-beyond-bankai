# MIRA — Implementation Plan (Split-Role, Contract-First)

## Phase 1: Shared Foundation (Locked on GitHub)
- `contracts/api_contract.md` (6 locked endpoints) & `contracts/scenarios_spec.md`.
- `AGENTS.md` (strict folder boundaries & technical guardrails).
- `docs/research.md`, `docs/plan.md`, `docs/skills.md`, and `docs/progress/` folder.

## Phase 2: Backend — Role A (`backend/` — Yash)
- Build `config.py`, `models.py`, `schemas.py`, `seed.py`, `memory.py`, `orchestrator.py`, `policy_compiler.py`, `main.py`, `Dockerfile`, `.dockerignore`.
- Implement all 6 locked routes on port `8080` serving `frontend/dist` at `/`.
- **Handoff:** After completing backend milestones, write `docs/progress/progress_y_v1.md` (and increment `v2`, `v3` for updates) listing completed endpoints, active model env vars, and any contract notes. Never edit `progress_d_*.md`.

## Phase 3: Frontend — Role B (`frontend/` — Dhruv)
1. **Project Setup:** React + Vite + Tailwind CSS + TypeScript. Proxy `/api` -> `http://localhost:8000` in `vite.config.ts`.
2. **API Client (`src/api.ts`):** Strict TypeScript interfaces matching `contracts/api_contract.md` 1-for-1; relative `/api/...` paths.
3. **Design System:** Light editorial fintech UI (`#F8F9FA` canvas, white cards, slate borders, `Inter` + monospace for IDs/telemetry). Emerald (Approve), Amber (Conditional Canary), Crimson (Hold).
4. **Dashboard Components:** Zero-login landing, `ScenarioBar` (`GET /api/scenarios`), safe `Memory OFF/ON` toggle + `Run Audit` button (pin `Memory OFF` baseline chip), Dual-Persona Audit cards + split view (`8 Approved` / `4 Held`), `HitlActionBar` (`POST /api/override`), `PolicyRegistry` (`GET /api/policies`) + `Reset Demo` (`POST /api/reset`), Telemetry + compliance footer.
5. **Handoff:** After completing frontend milestones, write `docs/progress/progress_d_v1.md` (and increment `v2`, `v3` for updates) listing built components, API wiring status, and build verification output. Never edit `progress_y_*.md`.

## Phase 4: Integration & QA (`tests/scenarios/` — Dhruv)
- Read latest `docs/progress/progress_y_v*.md` before final integration test.
- Verify `health`, `SCN-01` (Memory OFF vs ON), `override` policy write-back, and `reset`.
- Log final QA results in `docs/progress/progress_d_v2.md`.