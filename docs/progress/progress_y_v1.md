# Progress Log — Yash (Role A: Backend & Cloud) — `v1`

## Completed
- **Backend Foundation & Seed Data:**
  - Implemented `backend/config.py` (env-routed models, `GEMINI_API_VERSION`, deterministic `backend/mira.db` resolution for default SQLite URL, `FAST_THINKING_LEVEL`, `ESCALATION_THINKING_LEVEL`).
  - Implemented `backend/schemas.py` matching `contracts/api_contract.md` 1-for-1 (`snake_case`, numeric `amount_inr`, `Literal` enums, nullable `persona_audit`, `compiled_policy`, and `recommended_clean_gateway`).
  - Implemented `backend/models.py` (`HistoricalIncident`, `Policy`, `AuditRun`) and idempotent `backend/seed.py` (`INC-090`, `INC-019`, `INC-001`, `POL-001`, `POL-002`, and `SCN-01`..`SCN-04` with exact INR totals).
  - Implemented `backend/main.py` serving all 6 locked routes (`/api/health`, `/api/scenarios`, `/api/audit`, `/api/override`, `/api/policies` newest-first, `/api/reset`) plus conditional single-origin serving of `frontend/dist`.
- **Live `google-genai` Pipeline:**
  - Implemented `backend/memory.py` with cached `genai.Client` (`HttpOptions(api_version=...)`), `gemini-embedding-001` embeddings, lazy/startup `ensure_embeddings()`, deterministic SQL pre-filtering, `numpy` cosine similarity recall, and error scrubbing.
  - Implemented `backend/orchestrator.py` with flat Pydantic v2 structured output (`response_schema` + `response_json_schema` fallback + `model_validate_json()`), stateless `Memory OFF` audit on `FAST_MODEL` (`thinking_level="LOW"`), parallel `risk_auditor` / `payments_ops` personas (`asyncio.gather` + `asyncio.to_thread`), citation hallucination stripping, escalation to `ESCALATION_MODEL` (`thinking_level="LOW"`), and deterministic merchant/INR reconciliation.
  - Implemented `backend/policy_compiler.py` compiling `DENY_AND_ENFORCE` rationales into embedded `hitl_compiled` `Policy` rows with microsecond UTC timestamps so newest-first ordering is deterministic.
- **Latency Tuning & Production Container:**
  - Added `FAST_THINKING_LEVEL` (default `"MEDIUM"`) and `ESCALATION_THINKING_LEVEL` (default `"LOW"`) with safe `types.ThinkingLevel` validation (blocks `MINIMAL` on `gemini-4-carbon`, skips unknown values with warning) and removed `temperature` / sampling parameters.
  - Created multi-stage root `Dockerfile` (`node:lts` frontend build stage + `python:3.13-slim` runtime on port `8080`).

## Files Changed
- `backend/__init__.py`
- `backend/requirements.txt`
- `backend/config.py`
- `backend/schemas.py`
- `backend/models.py`
- `backend/seed.py`
- `backend/memory.py`
- `backend/orchestrator.py`
- `backend/policy_compiler.py`
- `backend/main.py`
- `Dockerfile`
- `docs/progress/progress_y_v1.md`

## Verified Checks
- **`GET /` single-origin check:** Tested against temporary `uvicorn backend.main:app --host 127.0.0.1 --port 8080`. Returned `HTTP 404` (`len=22`) because `frontend/node_modules` and `frontend/dist` are not present in this checkout (no `npm install` run per role boundary; `Dockerfile` Stage 1 builds `frontend/dist` cleanly via `npm ci && npm run build`).
- **`node tests/scenarios/run_scenarios.mjs --base-url http://127.0.0.1:8080`:** Exit code `0` — all 11 checks passed (`POST /api/reset`, `GET /api/health`, `GET /api/scenarios`, `SCN-01 OFF` `12/0 APPROVE`, `SCN-01 ON` `8/4 CONDITIONAL_CANARY`, `SCN-02` `APPROVE` both modes, `POST /api/override`, `GET /api/policies` newest-first, `SCN-03` post-HITL `3/3 CONDITIONAL_CANARY`, `SCN-04` `0/4 HOLD`, final `POST /api/reset`).
- **Before vs. After Latency & Token Telemetry (`thinking_level` tuning):**

| Scenario | Verdict | Approved/Held | Models Used | Escalated | Before (ms) | After (ms) | Before Tokens | After Tokens |
|---|---|---|---|---|---:|---:|---:|---:|
| SCN-01 OFF | APPROVE | 12/0 | gemini-4-helium | False | 5348 | 1645 | 2397 | 1189 |
| SCN-01 ON | CONDITIONAL_CANARY | 8/4 | gemini-4-helium,gemini-4-carbon | True | 27975 | 21665 | 13190 | 11273 |
| SCN-02 ON | APPROVE | 6/0 | gemini-4-helium | False | 14197 | 10411 | 8033 | 6562 |
| SCN-03 ON | CONDITIONAL_CANARY | 3/3 | gemini-4-helium,gemini-4-carbon | True | 23559 | 17949 | 11266 | 9680 |
| SCN-04 ON | HOLD | 0/4 | gemini-4-helium,gemini-4-carbon | True | 23436 | 17678 | 10298 | 8982 |
| Override (`POL-003`) | DENY_AND_ENFORCE | — | gemini-4-helium | False | 4614 | 9218 | 1352 | 1186 |

- Zero verdict or split regressions after setting `ESCALATION_THINKING_LEVEL="LOW"`.

## Blockers / Notes for Teammate
- Verified active model IDs: `FAST_MODEL=gemini-4-helium`, `ESCALATION_MODEL=gemini-4-carbon`, `EMBEDDING_MODEL=gemini-embedding-001` (with `FAST_THINKING_LEVEL=MEDIUM` and `ESCALATION_THINKING_LEVEL=LOW`; `MINIMAL` is blocked on `gemini-4-carbon`).
- `.env.example` is updated on `feat/backend` to reflect the active env vars.
- `Dockerfile` is ready for Cloud Build single-origin deployment (`node:lts` builds `frontend/dist` and copies it into `python:3.13-slim` serving port `8080`).
- Local `GET /` returned `404` only because `frontend/node_modules` and `frontend/dist` were absent locally; after merging `feat/frontend` or running `npm ci && npm run build` inside `frontend/`, FastAPI serves the built SPA directly at `/`.
