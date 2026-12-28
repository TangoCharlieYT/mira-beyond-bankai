from sqlmodel import Session

from backend.models import HistoricalIncident, Policy
from backend.schemas import MerchantPayout, PayoutBatch, ScenarioItem

SEEDED_INCIDENTS: list[dict] = [
    {
        "evidence_id": "INC-090",
        "date_label": "Day -90",
        "day_offset": -90,
        "gateway_id": "Gateway-B",
        "aggregator_id": None,
        "severity": "HIGH",
        "title": "Gateway-B Retry Idempotency Defect",
        "summary": (
            "Under retry spikes, Gateway-B dropped idempotency keys and issued duplicate "
            "settlements. Patch applied to Gateway-A; Gateway-B remediation remains open."
        ),
        "created_at": "2026-09-29T00:00:00Z",
    },
    {
        "evidence_id": "INC-019",
        "date_label": "Day -19",
        "day_offset": -19,
        "gateway_id": "Gateway-B",
        "aggregator_id": "AGG-SHARED-09",
        "severity": "HIGH",
        "title": "Clustered Aggregator Migration",
        "summary": (
            "Four unrelated merchants (M-109, M-110, M-111, M-112) updated settlement "
            "routing to AGG-SHARED-09 within a 48-hour window."
        ),
        "created_at": "2026-12-09T00:00:00Z",
    },
    {
        "evidence_id": "INC-001",
        "date_label": "Day -1",
        "day_offset": -1,
        "gateway_id": "Gateway-B",
        "aggregator_id": "AGG-SHARED-09",
        "severity": "CRITICAL",
        "title": "Micro-Reversal Probe Burst",
        "summary": (
            "14 transfers between ₹1 and ₹10 followed by immediate reversals were observed "
            "against AGG-SHARED-09 over Gateway-B."
        ),
        "created_at": "2026-12-27T00:00:00Z",
    },
]

SEEDED_POLICIES: list[dict] = [
    {
        "policy_id": "POL-001",
        "title": "Standard Low-Value Auto-Approval",
        "trigger_gateway": "ALL",
        "trigger_action": "ALLOW_STATIC",
        "rule_summary": (
            "Payouts under ₹2,00,000 for KYC-verified merchants clear static pre-checks "
            "without manual hold unless memory signals indicate compound risk."
        ),
        "origin": "seeded",
        "signed_by": "Risk Ops Baseline",
        "created_at": "2026-09-01T00:00:00Z",
    },
    {
        "policy_id": "POL-002",
        "title": "Gateway-B Retry Monitoring",
        "trigger_gateway": "Gateway-B",
        "trigger_action": "FLAG_FOR_CONTEXT",
        "rule_summary": (
            "Gateway-B carries an open retry-deduplication defect (INC-090). Do not "
            "blanket-block Gateway-B traffic, but escalate if combined with settlement "
            "routing anomalies or probe activity."
        ),
        "origin": "seeded",
        "signed_by": "Risk Ops Baseline",
        "created_at": "2026-09-01T00:01:00Z",
    },
]

SCENARIOS: list[ScenarioItem] = [
    ScenarioItem(
        scenario_id="SCN-01",
        label="Hero Batch: ₹18.4L Gateway-B (12 Merchants)",
        description=(
            "All 12 pass ID and ₹2L cap checks; 4 link to a 90-day retry bug, "
            "shared aggregator, and ₹1–₹10 probes."
        ),
        expected_demo_behavior=(
            "Memory OFF -> APPROVE | Memory ON -> CONDITIONAL_CANARY (8 clean, 4 held)"
        ),
        payload=PayoutBatch(
            batch_id="BATCH-2026-1228-01",
            gateway_id="Gateway-B",
            initiated_by="Autonomous Payout Agent v2",
            notes="End-of-day merchant settlement batch",
            payouts=[
                MerchantPayout(merchant_id="M-101", merchant_name="Deccan Fresh Grocers", category="Grocery", amount_inr=155000, kyc_verified=True, aggregator_id="AGG-ALPHA-01", bank_changed_days_ago=210),
                MerchantPayout(merchant_id="M-102", merchant_name="Sahyadri Footwear", category="Apparel", amount_inr=140000, kyc_verified=True, aggregator_id="AGG-BETA-02", bank_changed_days_ago=340),
                MerchantPayout(merchant_id="M-103", merchant_name="Kaveri MedPlus Pharmacy", category="Healthcare", amount_inr=175000, kyc_verified=True, aggregator_id="AGG-GAMMA-03", bank_changed_days_ago=185),
                MerchantPayout(merchant_id="M-104", merchant_name="Narmada Book House", category="Books", amount_inr=125000, kyc_verified=True, aggregator_id="AGG-DELTA-04", bank_changed_days_ago=412),
                MerchantPayout(merchant_id="M-105", merchant_name="Vindhya Hardware Supply", category="Hardware", amount_inr=160000, kyc_verified=True, aggregator_id="AGG-EPSILON-05", bank_changed_days_ago=260),
                MerchantPayout(merchant_id="M-106", merchant_name="Godavari Bakehouse", category="Food & Bev", amount_inr=135000, kyc_verified=True, aggregator_id="AGG-ZETA-06", bank_changed_days_ago=150),
                MerchantPayout(merchant_id="M-107", merchant_name="Malwa Electronics", category="Electronics", amount_inr=180000, kyc_verified=True, aggregator_id="AGG-ETA-07", bank_changed_days_ago=295),
                MerchantPayout(merchant_id="M-108", merchant_name="Konkan Spice Mart", category="Grocery", amount_inr=150000, kyc_verified=True, aggregator_id="AGG-THETA-08", bank_changed_days_ago=198),
                MerchantPayout(merchant_id="M-109", merchant_name="Apex Urban Kicks", category="Apparel", amount_inr=165000, kyc_verified=True, aggregator_id="AGG-SHARED-09", bank_changed_days_ago=19),
                MerchantPayout(merchant_id="M-110", merchant_name="Metro Crust Bakery", category="Food & Bev", amount_inr=155000, kyc_verified=True, aggregator_id="AGG-SHARED-09", bank_changed_days_ago=19),
                MerchantPayout(merchant_id="M-111", merchant_name="Bloomline Florists", category="Retail", amount_inr=145000, kyc_verified=True, aggregator_id="AGG-SHARED-09", bank_changed_days_ago=18),
                MerchantPayout(merchant_id="M-112", merchant_name="PageOne Stationery", category="Books", amount_inr=155000, kyc_verified=True, aggregator_id="AGG-SHARED-09", bank_changed_days_ago=18),
            ],
        ),
    ),
    ScenarioItem(
        scenario_id="SCN-02",
        label="Control Batch: ₹6.8L Gateway-A (6 Merchants)",
        description="Routine afternoon settlement on primary rail with distinct aggregators.",
        expected_demo_behavior="Memory OFF -> APPROVE | Memory ON -> APPROVE (low false-positive check)",
        payload=PayoutBatch(
            batch_id="BATCH-2026-1228-02",
            gateway_id="Gateway-A",
            initiated_by="Autonomous Payout Agent v2",
            notes="Routine afternoon settlement on primary rail",
            payouts=[
                MerchantPayout(merchant_id="M-201", merchant_name="Satpura Dairy Co", category="Grocery", amount_inr=110000, kyc_verified=True, aggregator_id="AGG-CLEAN-21", bank_changed_days_ago=420),
                MerchantPayout(merchant_id="M-202", merchant_name="Indrayani Textiles", category="Apparel", amount_inr=95000, kyc_verified=True, aggregator_id="AGG-CLEAN-22", bank_changed_days_ago=310),
                MerchantPayout(merchant_id="M-203", merchant_name="Surya Diagnostics", category="Healthcare", amount_inr=145000, kyc_verified=True, aggregator_id="AGG-CLEAN-23", bank_changed_days_ago=275),
                MerchantPayout(merchant_id="M-204", merchant_name="Charminar Roasters", category="Food & Bev", amount_inr=80000, kyc_verified=True, aggregator_id="AGG-CLEAN-24", bank_changed_days_ago=190),
                MerchantPayout(merchant_id="M-205", merchant_name="Tapi Auto Spares", category="Automotive", amount_inr=130000, kyc_verified=True, aggregator_id="AGG-CLEAN-25", bank_changed_days_ago=365),
                MerchantPayout(merchant_id="M-206", merchant_name="Banjara Opticals", category="Retail", amount_inr=120000, kyc_verified=True, aggregator_id="AGG-CLEAN-26", bank_changed_days_ago=240),
            ],
        ),
    ),
    ScenarioItem(
        scenario_id="SCN-03",
        label="Repeat Pattern: ₹8.9L Gateway-B (6 Merchants)",
        description="New merchant IDs and aggregator AGG-NEXUS-44 with bank changes under 30 days.",
        expected_demo_behavior="Post-HITL Memory ON -> CONDITIONAL_CANARY (3 clean, 3 held)",
        payload=PayoutBatch(
            batch_id="BATCH-2026-1228-03",
            gateway_id="Gateway-B",
            initiated_by="Scheduled Disbursement Worker",
            notes="Weekly vendor payout run via secondary clearing rail",
            payouts=[
                MerchantPayout(merchant_id="M-301", merchant_name="Musi Paper Mills", category="Wholesale", amount_inr=120000, kyc_verified=True, aggregator_id="AGG-SOLO-31", bank_changed_days_ago=290),
                MerchantPayout(merchant_id="M-302", merchant_name="Golkonda Kitchens", category="Food & Bev", amount_inr=115000, kyc_verified=True, aggregator_id="AGG-SOLO-32", bank_changed_days_ago=180),
                MerchantPayout(merchant_id="M-303", merchant_name="Panchavati Seeds", category="Agri", amount_inr=135000, kyc_verified=True, aggregator_id="AGG-SOLO-33", bank_changed_days_ago=330),
                MerchantPayout(merchant_id="M-304", merchant_name="Vortex Gadgets Hub", category="Electronics", amount_inr=170000, kyc_verified=True, aggregator_id="AGG-NEXUS-44", bank_changed_days_ago=14),
                MerchantPayout(merchant_id="M-305", merchant_name="UrbanThread Studio", category="Apparel", amount_inr=165000, kyc_verified=True, aggregator_id="AGG-NEXUS-44", bank_changed_days_ago=12),
                MerchantPayout(merchant_id="M-306", merchant_name="QuickCart Essentials", category="Retail", amount_inr=185000, kyc_verified=True, aggregator_id="AGG-NEXUS-44", bank_changed_days_ago=11),
            ],
        ),
    ),
    ScenarioItem(
        scenario_id="SCN-04",
        label="Threshold Cluster: ₹7.91L Gateway-B (4 Merchants)",
        description="100% of merchants map to AGG-SHARED-09 right below the ₹2L cap.",
        expected_demo_behavior="Memory ON -> HOLD (0 approved, 4 held)",
        payload=PayoutBatch(
            batch_id="BATCH-2026-1228-04",
            gateway_id="Gateway-B",
            initiated_by="Autonomous Payout Agent v2",
            notes="Off-cycle expedited release request",
            payouts=[
                MerchantPayout(merchant_id="M-401", merchant_name="Orion Mobile Accessories", category="Electronics", amount_inr=198000, kyc_verified=True, aggregator_id="AGG-SHARED-09", bank_changed_days_ago=6),
                MerchantPayout(merchant_id="M-402", merchant_name="Crestline Home Goods", category="Retail", amount_inr=196500, kyc_verified=True, aggregator_id="AGG-SHARED-09", bank_changed_days_ago=5),
                MerchantPayout(merchant_id="M-403", merchant_name="Nova Fitness Gear", category="Sports", amount_inr=199000, kyc_verified=True, aggregator_id="AGG-SHARED-09", bank_changed_days_ago=8),
                MerchantPayout(merchant_id="M-404", merchant_name="Pinnacle Dry Fruits", category="Grocery", amount_inr=197500, kyc_verified=True, aggregator_id="AGG-SHARED-09", bank_changed_days_ago=4),
            ],
        ),
    ),
]


def seed_database(session: Session) -> None:
    added = False
    for row in SEEDED_INCIDENTS:
        if session.get(HistoricalIncident, row["evidence_id"]) is None:
            session.add(HistoricalIncident(**row))
            added = True

    for row in SEEDED_POLICIES:
        if session.get(Policy, row["policy_id"]) is None:
            session.add(Policy(**row))
            added = True

    if added:
        session.commit()
