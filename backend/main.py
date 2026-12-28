from collections import Counter
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from time import perf_counter
from uuid import uuid4

from fastapi import Depends, FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlmodel import Session, select

import backend.models as models
from backend.config import get_settings
from backend.models import AuditRun, HistoricalIncident, Policy, get_session, init_db
from backend.schemas import (
    AuditRequest,
    AuditResponse,
    AuditTelemetry,
    HealthResponse,
    MerchantDecision,
    OverrideRequest,
    OverrideResponse,
    OverrideTelemetry,
    PersonaAudit,
    PersonaCard,
    PoliciesResponse,
    PolicyRecord,
    RecalledEvidence,
    ResetResponse,
    ScenariosResponse,
    SplitDecision,
    StaticChecks,
)
from backend.seed import SCENARIOS, seed_database

FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def _compute_static_checks(request: AuditRequest, cap_limit_inr: int) -> tuple[StaticChecks, set[str]]:
    payouts = request.batch.payouts
    agg_counts = Counter(p.aggregator_id for p in payouts)
    shared_aggs = {agg for agg, count in agg_counts.items() if count >= 2}
    collisions = sum(1 for p in payouts if p.aggregator_id in shared_aggs)
    checks = StaticChecks(
        all_kyc_verified=all(p.kyc_verified for p in payouts),
        all_under_cap=all(p.amount_inr < cap_limit_inr for p in payouts),
        cap_limit_inr=cap_limit_inr,
        total_batch_inr=sum(p.amount_inr for p in payouts),
        shared_aggregator_collisions=collisions,
    )
    return checks, shared_aggs


def _next_policy_id(session: Session) -> str:
    existing = session.exec(select(Policy.policy_id)).all()
    max_num = 0
    for pid in existing:
        if pid.startswith("POL-") and pid[4:].isdigit():
            max_num = max(max_num, int(pid[4:]))
    return f"POL-{max_num + 1:03d}"


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    with Session(models.engine) as session:
        seed_database(session)
    yield


app = FastAPI(title="MIRA API", version="0.1.0", lifespan=lifespan)


@app.get("/api/health", response_model=HealthResponse)
def health(session: Session = Depends(get_session)) -> HealthResponse:
    settings = get_settings()
    incident_count = len(session.exec(select(HistoricalIncident.evidence_id)).all())
    policy_count = len(session.exec(select(Policy.policy_id)).all())
    return HealthResponse(
        status="ok",
        fast_model=settings.FAST_MODEL,
        escalation_model=settings.ESCALATION_MODEL,
        embedding_model=settings.EMBEDDING_MODEL,
        seeded_incidents=incident_count,
        active_policies=policy_count,
    )


@app.get("/api/scenarios", response_model=ScenariosResponse)
def scenarios() -> ScenariosResponse:
    return ScenariosResponse(scenarios=SCENARIOS)


@app.post("/api/audit", response_model=AuditResponse)
def audit(
    payload: AuditRequest,
    session: Session = Depends(get_session),
) -> AuditResponse:
    # TODO: replace with Gemini pipeline in Prompt 2
    started = perf_counter()
    settings = get_settings()
    batch = payload.batch
    static_checks, shared_aggs = _compute_static_checks(payload, settings.CAP_LIMIT_INR)
    run_id = f"RUN-{uuid4().hex[:6]}"

    if not payload.memory_enabled:
        approved_merchants = [
            MerchantDecision(
                merchant_id=p.merchant_id,
                merchant_name=p.merchant_name,
                amount_inr=p.amount_inr,
                aggregator_id=p.aggregator_id,
                reason="Passed static KYC and cap checks (memory disabled)",
                cited_evidence_ids=[],
            )
            for p in batch.payouts
        ]
        risk_score = 12 if (static_checks.all_kyc_verified and static_checks.all_under_cap) else 45
        elapsed_ms = int((perf_counter() - started) * 1000)
        response = AuditResponse(
            audit_run_id=run_id,
            batch_id=batch.batch_id,
            gateway_id=batch.gateway_id,
            memory_enabled=False,
            verdict="APPROVE",
            risk_score=risk_score,
            executive_summary=(
                "All payouts cleared stateless KYC and ₹2L cap checks; historical "
                "memory and cross-batch correlation were disabled."
            ),
            static_checks=static_checks,
            recalled_evidence=[],
            persona_audit=None,
            split_decision=SplitDecision(
                recommended_clean_gateway=batch.gateway_id,
                approved_count=len(approved_merchants),
                held_count=0,
                approved_total_inr=static_checks.total_batch_inr,
                held_total_inr=0,
                approved_merchants=approved_merchants,
                held_merchants=[],
            ),
            hitl_required=False,
            telemetry=AuditTelemetry(
                models_used=[settings.FAST_MODEL],
                escalated=False,
                latency_ms=elapsed_ms,
                prompt_tokens=0,
                output_tokens=0,
                total_tokens=0,
            ),
        )
    else:
        batch_aggs = {p.aggregator_id for p in batch.payouts}
        incidents = session.exec(
            select(HistoricalIncident).order_by(HistoricalIncident.day_offset.asc())
        ).all()
        matched_incidents = [
            inc
            for inc in incidents
            if inc.gateway_id == batch.gateway_id
            or (inc.aggregator_id is not None and inc.aggregator_id in batch_aggs)
        ]

        policies = session.exec(
            select(Policy).order_by(Policy.created_at.desc(), Policy.policy_id.desc())
        ).all()
        matched_hitl_policies = [
            pol
            for pol in policies
            if pol.origin == "hitl_compiled"
            and pol.trigger_gateway in ("ALL", batch.gateway_id)
        ]

        recalled_evidence: list[RecalledEvidence] = []
        for idx, inc in enumerate(matched_incidents):
            recalled_evidence.append(
                RecalledEvidence(
                    evidence_id=inc.evidence_id,
                    evidence_type="incident",
                    date_label=inc.date_label,
                    title=inc.title,
                    summary=inc.summary,
                    severity=inc.severity,
                    relevance_score=round(min(0.98, 0.90 + idx * 0.03), 2),
                )
            )
        for pol in matched_hitl_policies:
            recalled_evidence.append(
                RecalledEvidence(
                    evidence_id=pol.policy_id,
                    evidence_type="policy",
                    date_label="Policy",
                    title=pol.title,
                    summary=pol.rule_summary,
                    severity="HIGH",
                    relevance_score=0.95,
                )
            )

        incident_ids_all = [inc.evidence_id for inc in matched_incidents]
        hitl_ids = [pol.policy_id for pol in matched_hitl_policies]

        approved_merchants = []
        held_merchants = []
        for p in batch.payouts:
            linked_aggs = p.aggregator_id in shared_aggs
            recent_change = p.bank_changed_days_ago < 30
            if linked_aggs and recent_change and (matched_incidents or matched_hitl_policies):
                cited = [
                    inc.evidence_id
                    for inc in matched_incidents
                    if inc.aggregator_id is None or inc.aggregator_id == p.aggregator_id
                ] + hitl_ids
                held_merchants.append(
                    MerchantDecision(
                        merchant_id=p.merchant_id,
                        merchant_name=p.merchant_name,
                        amount_inr=p.amount_inr,
                        aggregator_id=p.aggregator_id,
                        reason=(
                            f"Shares {p.aggregator_id} with bank change "
                            f"{p.bank_changed_days_ago}d ago on {batch.gateway_id}"
                        ),
                        cited_evidence_ids=cited,
                    )
                )
            else:
                approved_merchants.append(
                    MerchantDecision(
                        merchant_id=p.merchant_id,
                        merchant_name=p.merchant_name,
                        amount_inr=p.amount_inr,
                        aggregator_id=p.aggregator_id,
                        reason="Clean history, independent aggregator, no incident links",
                        cited_evidence_ids=[],
                    )
                )

        approved_total = sum(m.amount_inr for m in approved_merchants)
        held_total = sum(m.amount_inr for m in held_merchants)
        escalated = static_checks.shared_aggregator_collisions >= 2 or len(held_merchants) > 0

        if not held_merchants:
            verdict = "APPROVE"
            risk_score = 18
            clean_gateway = batch.gateway_id
            hitl_required = False
            exec_summary = (
                f"No aggregator collisions or matching incident clusters detected on "
                f"{batch.gateway_id}; all {len(approved_merchants)} payouts cleared."
            )
            auditor_card = PersonaCard(
                stance="APPROVE",
                headline="No linked historical risk signals found",
                rationale=(
                    f"Batch on {batch.gateway_id} has independent aggregators and no "
                    "matching recent bank changes or incident evidence."
                ),
                cited_evidence_ids=incident_ids_all,
            )
            ops_card = PersonaCard(
                stance="APPROVE",
                headline="Proceed with standard settlement",
                rationale=(
                    f"All {len(approved_merchants)} merchants pass static and memory checks; "
                    f"continue routing via {batch.gateway_id}."
                ),
                cited_evidence_ids=[],
            )
            synthesis = (
                f"Both reviewers cleared {len(approved_merchants)} payouts on "
                f"{batch.gateway_id} with no escalation needed."
            )
        elif not approved_merchants:
            verdict = "HOLD"
            risk_score = 94
            clean_gateway = None
            hitl_required = True
            exec_summary = (
                f"All {len(held_merchants)} payouts cluster on flagged aggregator routing "
                f"with recent bank changes on {batch.gateway_id}; holding full batch."
            )
            auditor_card = PersonaCard(
                stance="HOLD",
                headline="Full-batch concentration on flagged aggregator",
                rationale=(
                    f"Every merchant in {batch.batch_id} routes through a shared aggregator "
                    f"with recent bank changes (<30d) on {batch.gateway_id}."
                ),
                cited_evidence_ids=incident_ids_all + hitl_ids,
            )
            ops_card = PersonaCard(
                stance="HOLD",
                headline="No clean subset available to canary",
                rationale=(
                    "0 independent merchants remain to route safely; escalate entire batch "
                    "for Risk Officer decision."
                ),
                cited_evidence_ids=incident_ids_all[:1],
            )
            synthesis = (
                f"Stub arbiter escalated {len(held_merchants)}/{len(batch.payouts)} "
                "merchants to full HOLD pending Risk Officer review."
            )
        else:
            verdict = "CONDITIONAL_CANARY"
            risk_score = 84
            clean_gateway = "Gateway-A" if batch.gateway_id != "Gateway-A" else batch.gateway_id
            hitl_required = True
            exec_summary = (
                f"{len(approved_merchants)} clean merchants can settle safely; "
                f"{len(held_merchants)} linked merchants share aggregator routing with "
                f"recent bank changes on {batch.gateway_id}."
            )
            auditor_card = PersonaCard(
                stance="HOLD_OR_ISOLATE",
                headline="Compound aggregator collision and gateway risk pattern",
                rationale=(
                    f"Found {len(held_merchants)} merchants sharing an aggregator with "
                    f"bank changes <30d on {batch.gateway_id} alongside recalled evidence."
                ),
                cited_evidence_ids=incident_ids_all + hitl_ids,
            )
            ops_card = PersonaCard(
                stance="CONDITIONAL_CANARY",
                headline="Isolate linked subset; settle clean merchants",
                rationale=(
                    f"Route {len(approved_merchants)} clean merchants via {clean_gateway} "
                    f"and hold only the {len(held_merchants)} linked payouts."
                ),
                cited_evidence_ids=incident_ids_all[:1] + hitl_ids,
            )
            synthesis = (
                f"Stub arbiter approved Conditional Canary split: release "
                f"{len(approved_merchants)} clean payouts via {clean_gateway} and hold "
                f"{len(held_merchants)} linked payouts for Risk Officer review."
            )

        models_used = [settings.FAST_MODEL, settings.ESCALATION_MODEL] if escalated else [settings.FAST_MODEL]
        elapsed_ms = int((perf_counter() - started) * 1000)
        response = AuditResponse(
            audit_run_id=run_id,
            batch_id=batch.batch_id,
            gateway_id=batch.gateway_id,
            memory_enabled=True,
            verdict=verdict,
            risk_score=risk_score,
            executive_summary=exec_summary,
            static_checks=static_checks,
            recalled_evidence=recalled_evidence,
            persona_audit=PersonaAudit(
                risk_auditor=auditor_card,
                payments_ops=ops_card,
                arbiter_synthesis=synthesis,
            ),
            split_decision=SplitDecision(
                recommended_clean_gateway=clean_gateway,
                approved_count=len(approved_merchants),
                held_count=len(held_merchants),
                approved_total_inr=approved_total,
                held_total_inr=held_total,
                approved_merchants=approved_merchants,
                held_merchants=held_merchants,
            ),
            hitl_required=hitl_required,
            telemetry=AuditTelemetry(
                models_used=models_used,
                escalated=escalated,
                latency_ms=elapsed_ms,
                prompt_tokens=0,
                output_tokens=0,
                total_tokens=0,
            ),
        )

    session.add(
        AuditRun(
            audit_run_id=run_id,
            batch_id=batch.batch_id,
            gateway_id=batch.gateway_id,
            memory_enabled=payload.memory_enabled,
            verdict=response.verdict,
            risk_score=response.risk_score,
            request_json=payload.model_dump_json(),
            response_json=response.model_dump_json(),
            created_at=_utc_now_iso(),
        )
    )
    session.commit()
    return response


@app.post("/api/override", response_model=OverrideResponse)
def override(
    payload: OverrideRequest,
    session: Session = Depends(get_session),
) -> OverrideResponse:
    # TODO: replace with Gemini pipeline in Prompt 2
    started = perf_counter()
    settings = get_settings()
    run = session.get(AuditRun, payload.audit_run_id)
    if run is None:
        raise HTTPException(
            status_code=404,
            detail=f"Audit run '{payload.audit_run_id}' not found.",
        )

    run.override_action = payload.override_action
    run.override_rationale = payload.rationale
    run.signed_by = payload.signed_by
    session.add(run)

    compiled_policy: PolicyRecord | None = None
    if payload.override_action == "DENY_AND_ENFORCE":
        policy_id = _next_policy_id(session)
        created_at = _utc_now_iso()
        policy = Policy(
            policy_id=policy_id,
            title=f"Hold Linked {run.gateway_id} Override Rule",
            rule_summary=payload.rationale.strip(),
            trigger_gateway=run.gateway_id,
            trigger_action="HOLD_LINKED_SUBSET",
            origin="hitl_compiled",
            signed_by=payload.signed_by,
            created_at=created_at,
        )
        session.add(policy)
        compiled_policy = PolicyRecord(
            policy_id=policy.policy_id,
            title=policy.title,
            rule_summary=policy.rule_summary,
            trigger_gateway=policy.trigger_gateway,
            trigger_action=policy.trigger_action,
            origin="hitl_compiled",
            signed_by=policy.signed_by,
            created_at=policy.created_at,
        )

    session.commit()
    elapsed_ms = int((perf_counter() - started) * 1000)
    return OverrideResponse(
        audit_run_id=payload.audit_run_id,
        override_action=payload.override_action,
        audit_logged=True,
        signed_by=payload.signed_by,
        compiled_policy=compiled_policy,
        telemetry=OverrideTelemetry(
            models_used=[settings.FAST_MODEL],
            latency_ms=elapsed_ms,
            total_tokens=0,
        ),
    )


@app.get("/api/policies", response_model=PoliciesResponse)
def list_policies(session: Session = Depends(get_session)) -> PoliciesResponse:
    rows = session.exec(
        select(Policy).order_by(Policy.created_at.desc(), Policy.policy_id.desc())
    ).all()
    records = [
        PolicyRecord(
            policy_id=row.policy_id,
            title=row.title,
            rule_summary=row.rule_summary,
            trigger_gateway=row.trigger_gateway,
            trigger_action=row.trigger_action,
            origin=row.origin,
            signed_by=row.signed_by,
            created_at=row.created_at,
        )
        for row in rows
    ]
    return PoliciesResponse(policies=records)


@app.post("/api/reset", response_model=ResetResponse)
def reset_demo(session: Session = Depends(get_session)) -> ResetResponse:
    hitl_policies = session.exec(
        select(Policy).where(Policy.origin == "hitl_compiled")
    ).all()
    audit_runs = session.exec(select(AuditRun)).all()

    for pol in hitl_policies:
        session.delete(pol)
    for run in audit_runs:
        session.delete(run)
    session.commit()

    remaining = len(session.exec(select(Policy.policy_id)).all())
    return ResetResponse(
        status="reset_complete",
        removed_hitl_policies=len(hitl_policies),
        removed_audit_runs=len(audit_runs),
        active_policies_remaining=remaining,
    )


if FRONTEND_DIST.is_dir():
    assets_dir = FRONTEND_DIST / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="assets")

    @app.get("/{full_path:path}")
    def serve_frontend(full_path: str):
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404, detail="Not found")
        candidate = (FRONTEND_DIST / full_path).resolve()
        dist_root = FRONTEND_DIST.resolve()
        if full_path and candidate.is_file() and candidate.is_relative_to(dist_root):
            return FileResponse(candidate)
        return FileResponse(FRONTEND_DIST / "index.html")
