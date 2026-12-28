---
name: mira
description: MIRA project guardrails, Google GenAI and Cloud Run rules, TypeScript discipline, and Role A/B boundaries.
---

# MIRA — Active Agent Skills & Guardrails

Prioritize **Google Cloud / GenAI skills (`google/skills`)** patterns alongside `./AGENTS.md` and `./contracts/api_contract.md`.

## 1. Strict Role & Folder Boundaries (`AGENTS.md`)
- **Role B (Frontend & QA):** Edit ONLY inside `frontend/`, `tests/scenarios/`, and `docs/progress/progress_d_v*.md`.
- **Role A (Backend & Cloud):** Edit ONLY inside `backend/`, `Dockerfile`, `.dockerignore`, and `docs/progress/progress_y_v*.md`.
- Never silently edit shared files (`AGENTS.md`, `contracts/*`, `README.md`, `.env.example`, `.gitignore`, `LICENSE`, `docs/research.md`, `docs/plan.md`, `docs/skills.md`).

## 2. Google Cloud & GenAI Best Practices (`google/skills` — Primary)
- Use ONLY `from google import genai`; never import deprecated `google-generativeai`.
- Read `FAST_MODEL`, `ESCALATION_MODEL`, and `EMBEDDING_MODEL` from env via `backend/config.py`.
- Enforce structured JSON outputs via flat Pydantic v2 schemas and `model_validate_json()`.
- Single-origin Cloud Run container on port `8080` serving `frontend/dist` + `/api/*`.

## 3. TypeScript & React Discipline
- Strict TypeScript types in `frontend/src/api.ts` matching `contracts/api_contract.md` (`snake_case`, plain numeric `amount_inr`, nullable `persona_audit`).
- No `any` casts; handle `Memory OFF` (`persona_audit: null`, `recalled_evidence: []`) gracefully.

## 4. Clean Fintech Copy (No Fluff)
- Crisp, light editorial UI copy — zero generic AI jargon, zero neon/cyberpunk tropes.
- Always render the compliance footer: *"MIRA advises; it never moves money. Advisory prototype running on synthetic data — zero real funds or PII."*

## 5. Prove It Works
- Run `npm run build` in `frontend/` and confirm zero TypeScript or Vite errors before finishing.

## 6. Versioned Progress Logging (Zero Merge Conflicts)
- Never edit a shared `progress.md` or the teammate's progress file.
- At the end of a work session, write a **new** concise markdown log: `docs/progress/progress_d_v1.md` (Dhruv) or `docs/progress/progress_y_v1.md` (Yash), incrementing the version (`v2`, `v3`, etc.) on subsequent runs.
- Include only: **Completed**, **Files Changed**, **Verified Checks**, **Blockers / Notes for Teammate**.
## Single Source of Truth (Skills & Guardrails)
- `./AGENTS.md` and `./contracts/api_contract.md` override all other instructions.
- `./docs/skills.md` is the canonical copy of project skills; `.agents/skills/mira/SKILL.md` is only a mirror for agent auto-discovery. Never maintain diverging rules across both—if they differ, follow `./docs/skills.md`.
