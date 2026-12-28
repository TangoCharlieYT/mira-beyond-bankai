import json
from datetime import datetime, timezone
from time import perf_counter
from typing import Any

from pydantic import BaseModel
from sqlmodel import Session, select

from backend.config import get_settings
from backend.memory import embed_text, policy_embed_text
from backend.models import AuditRun, Policy
from backend.orchestrator import generate_structured
from backend.schemas import OverrideRequest, OverrideTelemetry, PolicyRecord


class _CompiledPolicyOutput(BaseModel):
    title: str
    rule_summary: str
    trigger_gateway: str
    trigger_action: str


def _utc_now_iso_micros() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def _next_policy_id(session: Session) -> str:
    existing = session.exec(select(Policy.policy_id)).all()
    max_num = 0
    for pid in existing:
        if pid.startswith("POL-") and pid[4:].isdigit():
            max_num = max(max_num, int(pid[4:]))
    return f"POL-{max_num + 1:03d}"


def _extract_audit_context(run: AuditRun) -> dict[str, Any]:
    exec_summary = ""
    clusters: dict[str, Any] = {}
    try:
        resp_data = json.loads(run.response_json)
        exec_summary = str(resp_data.get("executive_summary", ""))
    except Exception:
        pass
    try:
        req_data = json.loads(run.request_json)
        payouts = req_data.get("batch", {}).get("payouts", [])
        by_agg: dict[str, list[str]] = {}
        for p in payouts:
            agg = p.get("aggregator_id")
            mid = p.get("merchant_id")
            if agg and mid:
                by_agg.setdefault(agg, []).append(mid)
        clusters = {agg: mids for agg, mids in by_agg.items() if len(mids) >= 2}
    except Exception:
        pass
    return {
        "audit_run_id": run.audit_run_id,
        "batch_id": run.batch_id,
        "gateway_id": run.gateway_id,
        "verdict": run.verdict,
        "risk_score": run.risk_score,
        "executive_summary": exec_summary,
        "shared_aggregator_clusters": clusters,
    }


def _normalize_gateway(raw_gateway: str, fallback: str) -> str:
    value = raw_gateway.strip()
    if not value:
        return fallback
    if value.upper() == "ALL":
        return "ALL"
    if value.lower() == fallback.lower():
        return fallback
    return value


def compile_override_policy(
    session: Session,
    run: AuditRun,
    request: OverrideRequest,
) -> tuple[PolicyRecord, OverrideTelemetry]:
    started = perf_counter()
    settings = get_settings()
    context = _extract_audit_context(run)

    system_instruction = (
        "You compile a Risk Officer's one-line override rationale into a concise, "
        "reusable payout risk policy. Preserve the exact trigger gateway (e.g., Gateway-B "
        "or ALL). Use clear action labels such as HOLD_LINKED_SUBSET, HOLD_BATCH, or "
        "ESCALATE_REVIEW. Keep rule_summary general enough to catch future batches with "
        "new merchant IDs or aggregator IDs sharing the same risk pattern."
    )
    prompt = json.dumps(
        {
            "officer_rationale": request.rationale.strip(),
            "signed_by": request.signed_by,
            "audit_context": context,
        },
        ensure_ascii=False,
    )

    compiled, (_prompt_tok, _output_tok, total_tok) = generate_structured(
        model=settings.FAST_MODEL,
        system_instruction=system_instruction,
        prompt=prompt,
        schema_cls=_CompiledPolicyOutput,
        thinking_level=settings.FAST_THINKING_LEVEL,
    )

    title = compiled.title.strip() or f"Hold Linked {run.gateway_id} Override Rule"
    rule_summary = compiled.rule_summary.strip() or request.rationale.strip()
    trigger_gateway = _normalize_gateway(compiled.trigger_gateway, run.gateway_id)
    trigger_action = compiled.trigger_action.strip().upper() or "HOLD_LINKED_SUBSET"

    embedding_vec = embed_text(
        policy_embed_text(title, rule_summary, trigger_gateway, trigger_action)
    )
    policy_id = _next_policy_id(session)
    created_at = _utc_now_iso_micros()

    policy = Policy(
        policy_id=policy_id,
        title=title,
        rule_summary=rule_summary,
        trigger_gateway=trigger_gateway,
        trigger_action=trigger_action,
        origin="hitl_compiled",
        signed_by=request.signed_by,
        embedding_json=json.dumps(embedding_vec),
        created_at=created_at,
    )
    session.add(policy)

    record = PolicyRecord(
        policy_id=policy.policy_id,
        title=policy.title,
        rule_summary=policy.rule_summary,
        trigger_gateway=policy.trigger_gateway,
        trigger_action=policy.trigger_action,
        origin="hitl_compiled",
        signed_by=policy.signed_by,
        created_at=policy.created_at,
    )
    elapsed_ms = int((perf_counter() - started) * 1000)
    telemetry = OverrideTelemetry(
        models_used=[settings.FAST_MODEL],
        latency_ms=elapsed_ms,
        total_tokens=total_tok,
    )
    return record, telemetry
