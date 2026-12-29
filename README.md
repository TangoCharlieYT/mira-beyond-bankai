<div align="center">

# 🛡️ MIRA — Memory-Informed Risk Arbiter

### ⚡ The memory before money moves.

*“Static checks ask whether a payment is valid. MIRA asks whether we have seen this pattern before — before the money moves.”*

[![Hackathon](https://img.shields.io/badge/HACKATHON-GEMINI_4_SPRINTS_2026-6D28D9?style=for-the-badge&logo=google&logoColor=white)](https://github.com/TangoCharlieYT/mira-beyond-bankai)
[![Team](https://img.shields.io/badge/TEAM-BEYOND_BANKAI-0284C7?style=for-the-badge)](https://github.com/TangoCharlieYT/mira-beyond-bankai)
[![Track](https://img.shields.io/badge/TRACK-FINANCE_&_PAYMENTS-059669?style=for-the-badge)](https://github.com/TangoCharlieYT/mira-beyond-bankai)
[![License: MIT](https://img.shields.io/badge/LICENSE-MIT-10B981?style=for-the-badge)](./LICENSE)

<br/>

[![Live Demo](https://img.shields.io/badge/🚀_LIVE_DEMO-VISIT_APP-2563EB?style=for-the-badge)](https://YOUR_LIVE_WEBSITE_LINK_HERE)
[![Watch Demo](https://img.shields.io/badge/▶️_YOUTUBE-DEMO_VIDEO-FF0000?style=for-the-badge&logo=youtube&logoColor=white)](https://YOUR_YOUTUBE_VIDEO_LINK_HERE)

<br/>

`Institutional Memory` • `Dual-Persona AI Audit` • `Conditional Canary Splits` • `HITL Policy Compiler`

📍 **Crafted Live at Gemini 4 Sprints — Hyderabad Edition**

</div>

---

> **Advisory prototype · Synthetic data only.** MIRA does not move real funds or process PII.

---

## 👥 Project Title & Team Details

- **Project Title:** MIRA — Memory-Informed Risk Arbiter
- **Team Name:** `Beyond Bankai`
- **Repository:** https://github.com/TangoCharlieYT/mira-beyond-bankai
- **Live Website:** [Try MIRA Live](https://YOUR_LIVE_WEBSITE_LINK_HERE)
- **Demo Video:** [Watch the Walkthrough on YouTube](https://YOUR_YOUTUBE_VIDEO_LINK_HERE)

### 👥 Team Members

| Role | Member Name | Email Address | GitHub Profile |
| :--- | :--- | :--- | :--- |
| ⚡ **Full-Stack & AI Core** | **Dhruv Bhola** | `dharuvbhola@gmail.com` | [@Dhruv-Bhola](https://github.com/Dhruv-Bhola) |
| 👑 **Backend & Architecture** | **Yash Thakare** | `YASH_EMAIL_HERE` | [@TangoCharlieYT](https://github.com/TangoCharlieYT) |

---

## 🔄 How It Works (User Flow)

> *From Batch to Verdict to Policy:* MIRA adds institutional memory, dual-persona auditing, and human-in-the-loop (HITL) policy compilation before settlement batches execute.

![MIRA User Flow — From Batch to Verdict to Policy](./docs/assets/mira-flow.png)

- **Memory OFF:** A stateless check approves all 12 payments (₹18.4L).
- **Memory ON:** MIRA recalls linked incidents, runs a dual-persona audit, and issues a **Conditional Canary** split—releasing the 8 clean payments while isolating the 4 risky ones for human review.

---

## 🎯 Core Capabilities

- **Institutional Memory (Vector Recall):** Recalls past incidents (`INC-090`, `INC-019`, `INC-001`) and active policies (`POL-001`, `POL-002`) via `gemini-embedding-001` over local SQLite.
- **Dual-Persona Audit:** Runs a structured **Risk Auditor vs Payments Ops** debate to produce **Split Decisions** (`CONDITIONAL_CANARY`) rather than blind approvals or blanket freezes.
- **Human-in-the-Loop Policy Compilation:** Reviewer `DENY_AND_ENFORCE` overrides compile directly into structured live policies (`hitl_compiled`) stored newest-first at index `0` of the Policy Registry.
- **Tiered Model Routing:** Fast screening on `gemini-4-helium` (`FAST_MODEL`), deep escalations on `gemini-4-carbon` (`ESCALATION_MODEL`).

---

## 🏗️ System Architecture

![MIRA Architecture — Memory, Dual Audit, Human Oversight](./docs/assets/mira-architecture.png)

---

## ⚡ Quick Start (Local)

**1. Backend (FastAPI — Port 8000)**
```bash
# Ensure .env has your GEMINI_API_KEY
uvicorn backend.main:app --reload --port 8000
```

**2. Frontend (React + Vite)**
```bash
npm --prefix frontend install
npm --prefix frontend run dev
```

**3. Verify End-to-End QA Suite**
```bash
node tests/scenarios/run_scenarios.mjs
```

---

## ✅ Verified Scenarios (11/11 PASS)

| Scenario | Mode | Expected Outcome | Status |
| :--- | :--- | :--- | :--- |
| **SCN-01** Hero Batch (₹18.4L, Gateway-B) | Memory OFF | `APPROVE` (12 approved / 0 held, `persona_audit: null`) | **PASS** |
| **SCN-01** Hero Batch (₹18.4L, Gateway-B) | Memory ON | `CONDITIONAL_CANARY` (8 approved / 4 held) | **PASS** |
| **SCN-02** Clean Control Batch (₹6.8L, Gateway-A) | Both | `APPROVE` | **PASS** |
| **SCN-03** Reworded Repeat Pattern (Post-HITL) | Memory ON | `CONDITIONAL_CANARY` (3 approved / 3 held) | **PASS** |
| **SCN-04** Concentrated Threshold Cluster (₹7.91L) | Memory ON | `HOLD` (0 approved / 4 held) | **PASS** |

---

## 📁 Repository Structure

- `backend/` — FastAPI server, SQLite vector store, tiered Gemini routing, and policy compiler.
- `frontend/` — React, Vite, TypeScript, Tailwind CSS (Google News-inspired soft `#F6F8FC` UI, `मीरा | MIRA` lockup, animated split bar, policy recall pulse).
- `contracts/` — Shared API contract (`api_contract.md`).
- `docs/` — Canonical `skills.md`, `plan.md`, `research.md`, and handoff logs (`progress_y_v1.md`, `progress_d_v2.md`).
- `./docs/assets/` — README diagrams (`mira-flow.png`, `mira-architecture.png`).
- `.agents/skills/mira/SKILL.md` — Auto-discovery mirror for coding agents.
- `tests/scenarios/` — Standalone JSON payloads (`scn01`–`scn05`) and automated QA runner (`run_scenarios.mjs`).

---

## 📄 License

This project is licensed under the **MIT License** — see the [LICENSE](./LICENSE) file for details.

<div align="center">

Built by **Dhruv Bhola** & **Yash Thakare** · **Beyond Bankai (2026)**

</div>