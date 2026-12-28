from typing import Literal, Optional

from pydantic import BaseModel, Field

Verdict = Literal["APPROVE", "CONDITIONAL_CANARY", "HOLD"]
OverrideAction = Literal["DENY_AND_ENFORCE", "APPROVE_OVERRIDE"]
EvidenceType = Literal["incident", "policy"]
PolicyOrigin = Literal["seeded", "hitl_compiled"]
Severity = Literal["LOW", "MEDIUM", "HIGH", "CRITICAL"]


class HealthResponse(BaseModel):
    status: str
    fast_model: str
    escalation_model: str
    embedding_model: str
    seeded_incidents: int
    active_policies: int


class MerchantPayout(BaseModel):
    merchant_id: str
    merchant_name: str
    category: str
    amount_inr: int | float = Field(ge=0)
    kyc_verified: bool
    aggregator_id: str
    bank_changed_days_ago: int = Field(ge=0)


class PayoutBatch(BaseModel):
    batch_id: str
    gateway_id: str
    initiated_by: str
    notes: str
    payouts: list[MerchantPayout]


class ScenarioItem(BaseModel):
    scenario_id: str
    label: str
    description: str
    expected_demo_behavior: str
    payload: PayoutBatch


class ScenariosResponse(BaseModel):
    scenarios: list[ScenarioItem]


class AuditRequest(BaseModel):
    memory_enabled: bool
    batch: PayoutBatch


class StaticChecks(BaseModel):
    all_kyc_verified: bool
    all_under_cap: bool
    cap_limit_inr: int
    total_batch_inr: int | float
    shared_aggregator_collisions: int


class RecalledEvidence(BaseModel):
    evidence_id: str
    evidence_type: EvidenceType
    date_label: str
    title: str
    summary: str
    severity: Severity
    relevance_score: float


class PersonaCard(BaseModel):
    stance: str
    headline: str
    rationale: str
    cited_evidence_ids: list[str]


class PersonaAudit(BaseModel):
    risk_auditor: PersonaCard
    payments_ops: PersonaCard
    arbiter_synthesis: str


class MerchantDecision(BaseModel):
    merchant_id: str
    merchant_name: str
    amount_inr: int | float
    aggregator_id: str
    reason: str
    cited_evidence_ids: list[str]


class SplitDecision(BaseModel):
    recommended_clean_gateway: Optional[str] = None
    approved_count: int
    held_count: int
    approved_total_inr: int | float
    held_total_inr: int | float
    approved_merchants: list[MerchantDecision]
    held_merchants: list[MerchantDecision]


class AuditTelemetry(BaseModel):
    models_used: list[str]
    escalated: bool
    latency_ms: int
    prompt_tokens: int
    output_tokens: int
    total_tokens: int


class AuditResponse(BaseModel):
    audit_run_id: str
    batch_id: str
    gateway_id: str
    memory_enabled: bool
    verdict: Verdict
    risk_score: int = Field(ge=0, le=100)
    executive_summary: str
    static_checks: StaticChecks
    recalled_evidence: list[RecalledEvidence]
    persona_audit: Optional[PersonaAudit] = None
    split_decision: SplitDecision
    hitl_required: bool
    telemetry: AuditTelemetry


class OverrideRequest(BaseModel):
    audit_run_id: str
    override_action: OverrideAction
    rationale: str
    signed_by: str = "Risk Officer"


class PolicyRecord(BaseModel):
    policy_id: str
    title: str
    rule_summary: str
    trigger_gateway: str
    trigger_action: str
    origin: PolicyOrigin
    signed_by: str
    created_at: str


class OverrideTelemetry(BaseModel):
    models_used: list[str]
    latency_ms: int
    total_tokens: int


class OverrideResponse(BaseModel):
    audit_run_id: str
    override_action: OverrideAction
    audit_logged: bool
    signed_by: str
    compiled_policy: Optional[PolicyRecord] = None
    telemetry: OverrideTelemetry


class PoliciesResponse(BaseModel):
    policies: list[PolicyRecord]


class ResetResponse(BaseModel):
    status: str
    removed_hitl_policies: int
    removed_audit_runs: int
    active_policies_remaining: int
