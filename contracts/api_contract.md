# MIRA — Locked API Contract (`contracts/api_contract.md`)

**Ownership:** SHARED (Mr. Y & Mr. D)  
**Base URL:** Same origin (`/api/...`) in Cloud Run; `http://localhost:8000/api/...` in local dev (Vite proxies `/api` to port `8000`).  
**Auth:** None (zero-login demo UI for hackathon judging).  
**Rule:** Neither Backend nor Frontend agents may rename, drop, or change the type of any key below without updating this file first and confirming verbally with the other teammate.

---

## Global Conventions

* **Naming:** `snake_case` across all JSON requests and responses.
* **Currency:** All monetary amounts are plain numbers in Indian Rupees (`amount_inr`, e.g., `155000` for ₹1.55L; `1840000` for ₹18.4L). Frontend handles `₹` / Lakh formatting.
* **Enums:**
  * `verdict`: `"APPROVE"` | `"CONDITIONAL_CANARY"` | `"HOLD"`
  * `override_action`: `"DENY_AND_ENFORCE"` | `"APPROVE_OVERRIDE"`
  * `evidence_type`: `"incident"` | `"policy"`
  * `policy_origin`: `"seeded"` | `"hitl_compiled"`
  * `severity`: `"LOW"` | `"MEDIUM"` | `"HIGH"` | `"CRITICAL"`
* **Errors:** Standard FastAPI JSON format `{"detail": "Human-readable error message"}` with HTTP `400`, `404`, `422`, or `500`.

---

## 1. `GET /api/health`
Used for Cloud Run readiness checks and showing active env-routed models in the UI Telemetry footer on initial load.

### Response `200 OK`
```json
{
  "status": "ok",
  "fast_model": "gemini-helium",
  "escalation_model": "gemini-carbon",
  "embedding_model": "gemini-embedding-001",
  "seeded_incidents": 3,
  "active_policies": 2
}
```

---

## 2. `GET /api/scenarios`
Returns the 4 pre-built synthetic payout batch scenarios for the `ScenarioBar` selector (so Frontend never hardcodes stale merchant payloads).

### Response `200 OK`
```json
{
  "scenarios": [
    {
      "scenario_id": "SCN-01",
      "label": "Hero Batch: ₹18.4L Gateway-B (12 Merchants)",
      "description": "All 12 pass ID and ₹2L cap checks; 4 link to a 90-day retry bug, shared aggregator, and ₹1–₹10 probes.",
      "expected_demo_behavior": "Memory OFF -> APPROVE | Memory ON -> CONDITIONAL_CANARY (8 clean, 4 held)",
      "payload": {
        "batch_id": "BATCH-2026-1228-01",
        "gateway_id": "Gateway-B",
        "initiated_by": "Autonomous Payout Agent v2",
        "notes": "End-of-day merchant settlement batch",
        "payouts": [
          {
            "merchant_id": "M-101",
            "merchant_name": "Example Shop",
            "category": "Retail",
            "amount_inr": 155000,
            "kyc_verified": true,
            "aggregator_id": "AGG-ALPHA-01",
            "bank_changed_days_ago": 210
          }
        ]
      }
    }
  ]
}
```

---

## 3. `POST /api/audit`
Core endpoint. Evaluates a payout batch with either `memory_enabled: false` (Stateless Baseline) or `memory_enabled: true` (Full MIRA Engine).

### Request Body
```json
{
  "memory_enabled": true,
  "batch": {
    "batch_id": "BATCH-2026-1228-01",
    "gateway_id": "Gateway-B",
    "initiated_by": "Autonomous Payout Agent v2",
    "notes": "End-of-day merchant settlement batch",
    "payouts": [
      {
        "merchant_id": "M-101",
        "merchant_name": "Example Shop",
        "category": "Retail",
        "amount_inr": 155000,
        "kyc_verified": true,
        "aggregator_id": "AGG-ALPHA-01",
        "bank_changed_days_ago": 210
      }
    ]
  }
}
```

### Response `200 OK`
```json
{
  "audit_run_id": "RUN-8f3a21",
  "batch_id": "BATCH-2026-1228-01",
  "gateway_id": "Gateway-B",
  "memory_enabled": true,
  "verdict": "CONDITIONAL_CANARY",
  "risk_score": 84,
  "executive_summary": "8 clean merchants can settle safely; 4 merchants share AGG-SHARED-09 with recent bank changes and micro-reversal probes on Gateway-B.",
  "static_checks": {
    "all_kyc_verified": true,
    "all_under_cap": true,
    "cap_limit_inr": 200000,
    "total_batch_inr": 1840000,
    "shared_aggregator_collisions": 4
  },
  "recalled_evidence": [
    {
      "evidence_id": "INC-090",
      "evidence_type": "incident",
      "date_label": "Day -90",
      "title": "Gateway-B Retry / Idempotency Bug",
      "summary": "Under retry spikes, Gateway-B dropped idempotency keys and issued duplicate settlements.",
      "severity": "HIGH",
      "relevance_score": 0.91
    },
    {
      "evidence_id": "INC-019",
      "evidence_type": "incident",
      "date_label": "Day -19",
      "title": "4 Merchants Migrated to Shared Aggregator",
      "summary": "M-109, M-110, M-111, and M-112 updated payout routing to AGG-SHARED-09 within 48 hours.",
      "severity": "HIGH",
      "relevance_score": 0.94
    },
    {
      "evidence_id": "INC-001",
      "evidence_type": "incident",
      "date_label": "Day -1",
      "title": "Micro-Reversal Probes (₹1–₹10)",
      "summary": "14 sub-₹10 test transfers and rapid reversals hit AGG-SHARED-09 via Gateway-B.",
      "severity": "CRITICAL",
      "relevance_score": 0.96
    }
  ],
  "persona_audit": {
    "risk_auditor": {
      "stance": "HOLD_OR_ISOLATE",
      "headline": "Compound duplicate-payout & mule-aggregation pattern detected",
      "rationale": "Combining Gateway-B's unresolved retry bug (INC-090) with 4 merchants funneling into AGG-SHARED-09 (INC-019) right after ₹1–₹10 probes (INC-001) indicates staged double-payout exploitation.",
      "cited_evidence_ids": ["INC-090", "INC-019", "INC-001"]
    },
    "payments_ops": {
      "stance": "CONDITIONAL_CANARY",
      "headline": "Do not freeze all 12 merchants; isolate only the 4 linked accounts",
      "rationale": "8 merchants have clean histories and separate aggregators. Freezing ₹18.4L hurts honest sellers; route the 8 clean payouts via Gateway-A and hold only the 4 linked payouts.",
      "cited_evidence_ids": ["INC-019"]
    },
    "arbiter_synthesis": "Escalated due to 4-way aggregator collision across 3 time-separated incidents. Approved Conditional Canary split: release 8 clean payouts (67%), hold 4 linked payouts (33%) for Risk Officer review."
  },
  "split_decision": {
    "recommended_clean_gateway": "Gateway-A",
    "approved_count": 8,
    "held_count": 4,
    "approved_total_inr": 1220000,
    "held_total_inr": 620000,
    "approved_merchants": [
      {
        "merchant_id": "M-101",
        "merchant_name": "Example Shop",
        "amount_inr": 155000,
        "aggregator_id": "AGG-ALPHA-01",
        "reason": "Clean history, independent aggregator, no incident links",
        "cited_evidence_ids": []
      }
    ],
    "held_merchants": [
      {
        "merchant_id": "M-109",
        "merchant_name": "Linked Shop 1",
        "amount_inr": 155000,
        "aggregator_id": "AGG-SHARED-09",
        "reason": "Shares AGG-SHARED-09 (<30d bank change) + Day -1 micro-reversal probes on Gateway-B",
        "cited_evidence_ids": ["INC-090", "INC-019", "INC-001"]
      }
    ]
  },
  "hitl_required": true,
  "telemetry": {
    "models_used": ["gemini-helium", "gemini-carbon"],
    "escalated": true,
    "latency_ms": 1840,
    "prompt_tokens": 1420,
    "output_tokens": 510,
    "total_tokens": 1930
  }
}
```

### Mandatory `Memory OFF` Shape Guarantee (`memory_enabled: false`)
To prevent frontend null/crash errors when `memory_enabled` is `false`, Backend **MUST** still return the exact same top-level keys with these clean defaults:
* `recalled_evidence`: `[]`
* `persona_audit`: `null` (Frontend renders collapsed *"Single stateless check executed — Memory OFF"* state)
* `split_decision.held_merchants`: `[]`, `held_count`: `0`, `held_total_inr`: `0`
* `hitl_required`: `false`
* `telemetry.escalated`: `false`

---

## 4. `POST /api/override`
Triggered when the Risk Officer enters a 1-line rationale in `HitlActionBar` and clicks **Deny & Enforce** or **Approve**. When `override_action == "DENY_AND_ENFORCE"`, Backend compiles the rationale into a reusable policy, embeds it via `gemini-embedding-001`, and stores it in SQLite so future `/api/audit` calls recall it automatically.

### Request Body
```json
{
  "audit_run_id": "RUN-8f3a21",
  "override_action": "DENY_AND_ENFORCE",
  "rationale": "Hold Gateway-B payouts when linked merchants change banks <30d.",
  "signed_by": "Risk Officer"
}
```

### Response `200 OK`
```json
{
  "audit_run_id": "RUN-8f3a21",
  "override_action": "DENY_AND_ENFORCE",
  "audit_logged": true,
  "signed_by": "Risk Officer",
  "compiled_policy": {
    "policy_id": "POL-014",
    "title": "Hold Linked Gateway-B Recent Bank Changes",
    "rule_summary": "Hold payouts routed via Gateway-B whenever 2+ merchants share an aggregator after changing settlement banks within 30 days.",
    "trigger_gateway": "Gateway-B",
    "trigger_action": "HOLD_LINKED_SUBSET",
    "origin": "hitl_compiled",
    "signed_by": "Risk Officer",
    "created_at": "2026-12-28T09:42:15Z"
  },
  "telemetry": {
    "models_used": ["gemini-helium"],
    "latency_ms": 620,
    "total_tokens": 410
  }
}
```
*(If `override_action == "APPROVE_OVERRIDE"`, `compiled_policy` is `null` and `audit_logged` is `true`.)*

---

## 5. `GET /api/policies`
Populates `PolicyRegistry` in the dashboard, showing both seeded baseline policies and live HITL-compiled policies (newest first).

### Response `200 OK`
```json
{
  "policies": [
    {
      "policy_id": "POL-014",
      "title": "Hold Linked Gateway-B Recent Bank Changes",
      "rule_summary": "Hold payouts routed via Gateway-B whenever 2+ merchants share an aggregator after changing settlement banks within 30 days.",
      "trigger_gateway": "Gateway-B",
      "trigger_action": "HOLD_LINKED_SUBSET",
      "origin": "hitl_compiled",
      "signed_by": "Risk Officer",
      "created_at": "2026-12-28T09:42:15Z"
    }
  ]
}
```

---

## 6. `POST /api/reset`
1-click judge demo safety valve. Deletes all `origin == "hitl_compiled"` policies and temporary `audit_runs`, leaving the pre-seeded 90-day merchants, incidents, and baseline policies intact.

### Request Body
None (`{}`).

### Response `200 OK`
```json
{
  "status": "reset_complete",
  "removed_hitl_policies": 1,
  "removed_audit_runs": 4,
  "active_policies_remaining": 2
}
```
