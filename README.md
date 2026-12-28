# MIRA — Memory-Informed Risk Arbiter

**Track:** Finance | **Team:** Beyond Bankai (Yash Thakare & Dhruv Bhola)  
**Live Demo:** `[ADD_LIVE_CLOUD_RUN_URL_TOMORROW]`

> **Compliance & Safety Notice:** MIRA is a pre-execution decision-support prototype running on synthetic data. **MIRA advises; it never moves money**, holds no live credentials, and processes zero real PII or funds.

---

## 1. What MIRA Solves

Static payment checks ask whether a single transaction looks valid right now. **MIRA asks whether we have seen this pattern before—before the money moves.**

In an illustrative 12-merchant payout batch (₹18.4 lakh) routed through a partner payment gateway (`Gateway-B`), every individual payout passes ID verification and sits safely below the ₹2 lakh auto-approval cap:
* **Memory OFF (Stateless Baseline):** Approves all 12 payments blindly.
* **Memory ON (MIRA Gate):** Connects 4 of the 12 merchants to a 90-day-old gateway retry/idempotency bug (`Day -90`), a quiet migration to one shared bank aggregator (`Day -19`), and recent ₹1–₹10 micro-reversal probes (`Day -1`).
* **Conditional Canary Split:** Releases the **8 clean merchants (67%)** without interrupting legitimate business and isolates only the **4 risky merchants (33%)** for human Risk Officer review.
* **Self-Writing Policy Loop:** When the Risk Officer clicks **Deny & Enforce** with a one-line rationale, MIRA compiles that decision into a reusable policy written back to memory so reworded repeat attempts are caught immediately.

---

## 2. System Architecture

```text
React + Vite + Tailwind UI (Served by FastAPI on Cloud Run — Zero CORS, Zero Login Wall)
        │
        ▼
Python + FastAPI Orchestrator (google-genai SDK)
        ├──► 1. Deterministic Pre-Filter & Checks (SQLite + SQLModel: merchant/gateway/aggregator)
        ├──► 2. Semantic Recall (gemini-embedding-001 top-k incidents & active policies)
        ├──► 3. Tiered Gemini Audit (Env-routed FAST_MODEL parallel Risk Auditor vs. Payments Ops
        │        + ESCALATION_MODEL Final Arbiter on compound risk / persona conflict)
        ├──► 4. Schema Guard (Typed Pydantic/JSON verdict with verified Evidence IDs + Telemetry)
        └──► 5. HITL Queue & Policy Compiler (Human override -> new policy written back to memory)
```

---

## 3. Planned Repository Directory & Strict Ownership

Both teammates clone the full repository, while strictly editing only their owned paths to prevent merge conflicts across AI coding tools (Antigravity / VS Code).

```text
mira-beyond-bankai/
├── AGENTS.md                        # [SHARED] AI agent guardrails & folder boundaries
├── README.md                        # [SHARED] Architecture, setup & demo guide
├── .env.example                     # [SHARED] Environment variable template (no secrets)
├── .gitignore                       # [SHARED] Ignores .env, .venv, node_modules, local DBs
├── contracts/
│   └── api_contract.md              # [SHARED] Locked endpoint paths & exact JSON schemas
├── backend/                         # [ROLE A — MR. Y ONLY]
│   ├── main.py                      # FastAPI routes + static serving of frontend/dist
│   ├── config.py                    # Env config (GEMINI_API_KEY, FAST_MODEL, ESCALATION_MODEL)
│   ├── models.py                    # SQLModel tables (Merchants, Incidents, Policies, AuditRuns)
│   ├── schemas.py                   # Pydantic request/response & LLM structured output schemas
│   ├── seed.py                      # Synthetic 90-day dataset loader + demo reset helper
│   ├── memory.py                    # SQL pre-filter + gemini-embedding-001 cosine recall
│   ├── orchestrator.py              # Memory OFF baseline vs. Memory ON dual-persona + escalation
│   └── policy_compiler.py           # Compiles 1-line HITL rationale into reusable policy
├── frontend/                        # [ROLE B — MR. D ONLY]
│   ├── index.html
│   ├── package.json
│   └── src/
│       ├── api.ts                   # Fetch client strictly matching contracts/api
