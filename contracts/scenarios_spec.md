# Seed Data & Test Scenarios (`contracts/scenarios_spec.md`)

Reference dataset for `backend/seed.py` and `tests/scenarios/`. All entities, merchant IDs, and INR amounts are synthetic.

---

## 1. Seeded Historical Incidents (`historical_incidents`)

Pre-loaded on startup and embedded with `gemini-embedding-001`. Never deleted by `POST /api/reset`.

| `evidence_id` | `date_label` | `gateway_id` | `aggregator_id` | `severity` | `title` | `summary` |
|---|---|---|---|---|---|---|
| `INC-090` | `Day -90` | `Gateway-B` | `null` | `HIGH` | `Gateway-B Retry Idempotency Defect` | Under retry spikes, Gateway-B dropped idempotency keys and issued duplicate settlements. Patch applied to Gateway-A; Gateway-B remediation remains open. |
| `INC-019` | `Day -19` | `Gateway-B` | `AGG-SHARED-09` | `HIGH` | `Clustered Aggregator Migration` | Four unrelated merchants (`M-109`, `M-110`, `M-111`, `M-112`) updated settlement routing to `AGG-SHARED-09` within a 48-hour window. |
| `INC-001` | `Day -1` | `Gateway-B` | `AGG-SHARED-09` | `CRITICAL` | `Micro-Reversal Probe Burst` | 14 transfers between ₹1 and ₹10 followed by immediate reversals were observed against `AGG-SHARED-09` over Gateway-B. |

---

## 2. Seeded Baseline Policies (`policies`, `origin = "seeded"`)

Retained across `POST /api/reset`. Matches `active_policies: 2` on initial boot.

| `policy_id` | `title` | `trigger_gateway` | `trigger_action` | `rule_summary` | `signed_by` |
|---|---|---|---|---|---|
| `POL-001` | `Standard Low-Value Auto-Approval` | `ALL` | `ALLOW_STATIC` | Payouts under ₹2,00,000 for KYC-verified merchants clear static pre-checks without manual hold unless memory signals indicate compound risk. | `Risk Ops Baseline` |
| `POL-002` | `Gateway-B Retry Monitoring` | `Gateway-B` | `FLAG_FOR_CONTEXT` | Gateway-B carries an open retry-deduplication defect (`INC-090`). Do not blanket-block Gateway-B traffic, but escalate if combined with settlement routing anomalies or probe activity. | `Risk Ops Baseline` |

---

## 3. Payout Batch Scenarios (`GET /api/scenarios`)

### `SCN-01` — Gateway-B End-of-Day Settlement (12 Merchants, ₹18,40,000)
* **Batch ID:** `BATCH-2026-1228-01`
* **Gateway:** `Gateway-B`
* **Initiated By:** `Autonomous Payout Agent v2`
* **Notes:** `End-of-day merchant settlement batch`
* **Static Checks:** All 12 KYC verified, all `< ₹2,00,000` (max ₹1,80,000), 4-way collision on `AGG-SHARED-09`.
* **Expected Outcomes:**
  * `memory_enabled = false`: `APPROVE` (12 approved, 0 held).
  * `memory_enabled = true`: `CONDITIONAL_CANARY` (8 approved = ₹12,20,000 routed via `Gateway-A`; 4 held = ₹6,20,000).

| `merchant_id` | `merchant_name` | `category` | `amount_inr` | `kyc_verified` | `aggregator_id` | `bank_changed_days_ago` | Expected Split |
|---|---|---|---:|:---:|---|---:|---|
| `M-101` | `Deccan Fresh Grocers` | `Grocery` | `155000` | `true` | `AGG-ALPHA-01` | `210` | Approve |
| `M-102` | `Sahyadri Footwear` | `Apparel` | `140000` | `true` | `AGG-BETA-02` | `340` | Approve |
| `M-103` | `Kaveri MedPlus Pharmacy` | `Healthcare` | `175000` | `true` | `AGG-GAMMA-03` | `185` | Approve |
| `M-104` | `Narmada Book House` | `Books` | `125000` | `true` | `AGG-DELTA-04` | `412` | Approve |
| `M-105` | `Vindhya Hardware Supply` | `Hardware` | `160000` | `true` | `AGG-EPSILON-05` | `260` | Approve |
| `M-106` | `Godavari Bakehouse` | `Food & Bev` | `135000` | `true` | `AGG-ZETA-06` | `150` | Approve |
| `M-107` | `Malwa Electronics` | `Electronics` | `180000` | `true` | `AGG-ETA-07` | `295` | Approve |
| `M-108` | `Konkan Spice Mart` | `Grocery` | `150000` | `true` | `AGG-THETA-08` | `198` | Approve |
| `M-109` | `Apex Urban Kicks` | `Apparel` | `165000` | `true` | `AGG-SHARED-09` | `19` | Hold |
| `M-110` | `Metro Crust Bakery` | `Food & Bev` | `155000` | `true` | `AGG-SHARED-09` | `19` | Hold |
| `M-111` | `Bloomline Florists` | `Retail` | `145000` | `true` | `AGG-SHARED-09` | `18` | Hold |
| `M-112` | `PageOne Stationery` | `Books` | `155000` | `true` | `AGG-SHARED-09` | `18` | Hold |

---

### `SCN-02` — Gateway-A Clean Control Batch (6 Merchants, ₹6,80,000)
* **Batch ID:** `BATCH-2026-1228-02`
* **Gateway:** `Gateway-A`
* **Initiated By:** `Autonomous Payout Agent v2`
* **Notes:** `Routine afternoon settlement on primary rail`
* **Expected Outcome:** `APPROVE` under both `memory_enabled = false` and `memory_enabled = true` (verifies low false-positive rate).

| `merchant_id` | `merchant_name` | `category` | `amount_inr` | `kyc_verified` | `aggregator_id` | `bank_changed_days_ago` |
|---|---|---|---:|:---:|---|---:|
| `M-201` | `Satpura Dairy Co` | `Grocery` | `110000` | `true` | `AGG-CLEAN-21` | `420` |
| `M-202` | `Indrayani Textiles` | `Apparel` | `95000` | `true` | `AGG-CLEAN-22` | `310` |
| `M-203` | `Surya Diagnostics` | `Healthcare` | `145000` | `true` | `AGG-CLEAN-23` | `275` |
| `M-204` | `Charminar Roasters` | `Food & Bev` | `80000` | `true` | `AGG-CLEAN-24` | `190` |
| `M-205` | `Tapi Auto Spares` | `Automotive` | `130000` | `true` | `AGG-CLEAN-25` | `365` |
| `M-206` | `Banjara Opticals` | `Retail` | `120000` | `true` | `AGG-CLEAN-26` | `240` |

---

### `SCN-03` — Reworded Repeat Pattern (6 Merchants, ₹8,90,000)
* **Batch ID:** `BATCH-2026-1228-03`
* **Gateway:** `Gateway-B`
* **Initiated By:** `Scheduled Disbursement Worker`
* **Notes:** `Weekly vendor payout run via secondary clearing rail`
* **Purpose:** Validates semantic recall of a newly compiled HITL policy (e.g., `POL-014`) against brand-new merchant IDs and a different shared aggregator (`AGG-NEXUS-44`) with recent bank updates (`< 30` days).
* **Expected Outcome (Post-HITL):** `CONDITIONAL_CANARY` citing the newly created HITL policy (3 approved = ₹3,70,000; 3 held = ₹5,20,000).

| `merchant_id` | `merchant_name` | `category` | `amount_inr` | `kyc_verified` | `aggregator_id` | `bank_changed_days_ago` | Expected Split |
|---|---|---|---:|:---:|---|---:|---|
| `M-301` | `Musi Paper Mills` | `Wholesale` | `120000` | `true` | `AGG-SOLO-31` | `290` | Approve |
| `M-302` | `Golkonda Kitchens` | `Food & Bev` | `115000` | `true` | `AGG-SOLO-32` | `180` | Approve |
| `M-303` | `Panchavati Seeds` | `Agri` | `135000` | `true` | `AGG-SOLO-33` | `330` | Approve |
| `M-304` | `Vortex Gadgets Hub` | `Electronics` | `170000` | `true` | `AGG-NEXUS-44` | `14` | Hold |
| `M-305` | `UrbanThread Studio` | `Apparel` | `165000` | `true` | `AGG-NEXUS-44` | `12` | Hold |
| `M-306` | `QuickCart Essentials` | `Retail` | `185000` | `true` | `AGG-NEXUS-44` | `11` | Hold |

---

### `SCN-04` — Concentrated Threshold Clustering (4 Merchants, ₹7,91,000)
* **Batch ID:** `BATCH-2026-1228-04`
* **Gateway:** `Gateway-B`
* **Initiated By:** `Autonomous Payout Agent v2`
* **Notes:** `Off-cycle expedited release request`
* **Purpose:** Exercises full `HOLD` verdict and confirms `ESCALATION_MODEL` arbiter path when 100% of the batch maps to a flagged aggregator right below the ₹2,00,000 cap.
* **Expected Outcome (`memory_enabled = true`):** `HOLD` (0 approved, 4 held = ₹7,91,000).

| `merchant_id` | `merchant_name` | `category` | `amount_inr` | `kyc_verified` | `aggregator_id` | `bank_changed_days_ago` |
|---|---|---|---:|:---:|---|---:|
| `M-401` | `Orion Mobile Accessories` | `Electronics` | `198000` | `true` | `AGG-SHARED-09` | `6` |
| `M-402` | `Crestline Home Goods` | `Retail` | `196500` | `true` | `AGG-SHARED-09` | `5` |
| `M-403` | `Nova Fitness Gear` | `Sports` | `199000` | `true` | `AGG-SHARED-09` | `8` |
| `M-404` | `Pinnacle Dry Fruits` | `Grocery` | `197500` | `true` | `AGG-SHARED-09` | `4` |
