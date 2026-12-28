# MIRA — Scenario QA & Judge Demo Checklist

Matches `contracts/api_contract.md` and `contracts/scenarios_spec.md`.

## Automated Smoke Check (once backend is running)
```bash
node tests/scenarios/run_scenarios.mjs
# or against Cloud Run / single-origin port 8080:
node tests/scenarios/run_scenarios.mjs --base-url http://localhost:8080
```

## Manual UI Verification Checklist
- [ ] **Zero-login landing:** Opens directly onto the MIRA dashboard (no auth wall, modal, or login prompt).
- [ ] **Initial telemetry & health:** Header shows `API OK`; footer shows `fast_model`, `escalation_model`, `embedding_model` from `GET /api/health` and exact compliance text: *"MIRA advises; it never moves money. Advisory prototype running on synthetic data — zero real funds or PII."*
- [ ] **ScenarioBar (`GET /api/scenarios`):** Loads all 4 scenarios dynamically (`SCN-01`..`SCN-04`) with merchant count and INR total computed from API payload.
- [ ] **Safe Memory toggle:** Flipping `Memory OFF` / `Memory ON` does **not** fire `POST /api/audit`; network request triggers only on clicking **Run Audit**.
- [ ] **`SCN-01` Memory OFF:** Returns `APPROVE`, 12 approved / 0 held, `recalled_evidence: []`, collapsed *"Single stateless check executed — Memory OFF"* panel, and pins the compact **Baseline (Memory OFF)** chip.
- [ ] **`SCN-01` Memory ON:** Flips to `CONDITIONAL_CANARY`, displays **Live flip** chip (`OFF: APPROVE → ON: CONDITIONAL_CANARY`), recalled evidence (`INC-090`, `INC-019`, `INC-001`), Dual-Persona Audit cards (**Risk Auditor** vs **Payments Ops** + **Arbiter Synthesis**), and **8 Approved (₹12.2L, 67%)** vs **4 Held (₹6.2L, 33%)** split view.
- [ ] **Interactive citations:** Clicking an `INC-*` badge in a persona card or held merchant row scrolls to and pulses that evidence card.
- [ ] **`SCN-02` Clean Control:** Returns `APPROVE` under both Memory OFF and Memory ON (low false-positive check).
- [ ] **`HitlActionBar` (`POST /api/override`):** Entering a 1-line rationale and clicking **Deny & Enforce** disables both buttons during the request, compiles a `hitl_compiled` policy, and immediately refreshes `PolicyRegistry` with the new policy at the top.
- [ ] **`SCN-03` Repeat Pattern (post-HITL):** Returns `CONDITIONAL_CANARY` (3 approved = ₹3.7L, 3 held = ₹5.2L) on `AGG-NEXUS-44`.
- [ ] **`SCN-04` Threshold Clustering:** Returns `HOLD` (0 approved, 4 held = ₹7.91L) with `Arbiter Escalated` badge.
- [ ] **Reset Demo (`POST /api/reset`):** 1-click reset clears temporary HITL policies and pinned audit states, restores baseline 2 `seeded` policies, and displays reset confirmation notice.
