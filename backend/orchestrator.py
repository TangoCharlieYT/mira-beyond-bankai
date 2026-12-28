import asyncio
import json
import logging
from time import perf_counter
from typing import Any, Optional, TypeVar

from google.genai import types
from google.genai.errors import ClientError
from pydantic import BaseModel, Field
from sqlmodel import Session

from backend.config import get_settings
from backend.memory import analyze_batch_signals, get_genai_client, recall_evidence
from backend.schemas import (
    AuditResponse,
    AuditTelemetry,
    MerchantDecision,
    PayoutBatch,
    PersonaAudit,
    PersonaCard,
    RecalledEvidence,
    SplitDecision,
    Verdict,
)

T = TypeVar("T", bound=BaseModel)
logger = logging.getLogger(__name__)


class _StatelessCheckOutput(BaseModel):
    risk_score: int = Field(ge=0, le=100)
    executive_summary: str
    merchant_reason: str


class _PersonaOutput(BaseModel):
    stance: str
    headline: str
    rationale: str
    cited_evidence_ids: list[str]


class _MerchantReason(BaseModel):
    merchant_id: str
    reason: str
    cited_evidence_ids: list[str]


class _ArbiterOutput(BaseModel):
    verdict: Verdict
    risk_score: int = Field(ge=0, le=100)
    executive_summary: str
    arbiter_synthesis: str
    recommended_clean_gateway: Optional[str] = None
    held_merchant_ids: list[str]
    merchant_reasons: list[_MerchantReason]


def _extract_usage(response: Any) -> tuple[int, int, int]:
    meta = getattr(response, "usage_metadata", None)
    if meta is None:
        return 0, 0, 0
    prompt_tok = int(getattr(meta, "prompt_token_count", None) or 0)
    output_tok = int(getattr(meta, "candidates_token_count", None) or 0)
    total_tok = int(getattr(meta, "total_token_count", None) or (prompt_tok + output_tok))
    return prompt_tok, output_tok, total_tok


def _strip_code_fences(raw: str) -> str:
    text = raw.strip()
    if text.startswith("```"):
        lines = text.splitlines()
        if lines and lines[0].startswith("```"):
            lines = lines[1:]
        if lines and lines[-1].strip() == "```":
            lines = lines[:-1]
        text = "\n".join(lines).strip()
    return text


def _resolve_thinking_config(
    level_name: Optional[str],
    model: str,
) -> Optional[types.ThinkingConfig]:
    if not level_name:
        return None
    normalized = level_name.strip().upper()
    if not normalized:
        return None
    try:
        level_enum = types.ThinkingLevel[normalized]
    except KeyError:
        logger.warning("Unknown thinking level '%s' for %s; skipping thinking_config.", level_name, model)
        return None
    if level_enum == types.ThinkingLevel.MINIMAL and "carbon" in model.lower():
        logger.warning("Ignoring MINIMAL thinking level for %s.", model)
        return None
    return types.ThinkingConfig(thinking_level=level_enum)


def generate_structured(
    model: str,
    system_instruction: str,
    prompt: str,
    schema_cls: type[T],
    thinking_level: Optional[str] = None,
) -> tuple[T, tuple[int, int, int]]:
    client = get_genai_client()
    thinking_config = _resolve_thinking_config(thinking_level, model)
    config_kwargs: dict[str, Any] = {
        "system_instruction": system_instruction,
        "response_mime_type": "application/json",
        "response_schema": schema_cls,
    }
    if thinking_config is not None:
        config_kwargs["thinking_config"] = thinking_config
    config = types.GenerateContentConfig(**config_kwargs)
    try:
        response = client.models.generate_content(
            model=model,
            contents=prompt,
            config=config,
        )
    except ClientError as exc:
        err_text = str(exc).lower()
        if "schema" in err_text or "additional" in err_text or "unsupported" in err_text:
            fallback_kwargs: dict[str, Any] = {
                "system_instruction": system_instruction,
                "response_mime_type": "application/json",
                "response_json_schema": schema_cls.model_json_schema(),
            }
            if thinking_config is not None:
                fallback_kwargs["thinking_config"] = thinking_config
            response = client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(**fallback_kwargs),
            )
        else:
            raise

    raw_text = _strip_code_fences(getattr(response, "text", None) or "")
    if not raw_text:
        raise RuntimeError(f"Model '{model}' returned an empty JSON response.")
    parsed = schema_cls.model_validate_json(raw_text)
    return parsed, _extract_usage(response)


def _filter_citations(ids: list[str], valid_ids: set[str]) -> list[str]:
    seen: set[str] = set()
    cleaned: list[str] = []
    for eid in ids:
        if eid in valid_ids and eid not in seen:
            seen.add(eid)
            cleaned.append(eid)
    return cleaned


def _dedupe_models(models: list[str]) -> list[str]:
    seen: set[str] = set()
    result: list[str] = []
    for name in models:
        if name and name not in seen:
            seen.add(name)
            result.append(name)
    return result


def run_stateless_audit(run_id: str, batch: PayoutBatch) -> AuditResponse:
    started = perf_counter()
    settings = get_settings()
    signals = analyze_batch_signals(batch, settings.CAP_LIMIT_INR)
    static_checks = signals["static_checks"]

    payout_summary = [
        {
            "merchant_id": p.merchant_id,
            "merchant_name": p.merchant_name,
            "category": p.category,
            "amount_inr": p.amount_inr,
            "kyc_verified": p.kyc_verified,
        }
        for p in batch.payouts
    ]
    prompt = json.dumps(
        {
            "mode": "STATELESS_NO_MEMORY",
            "batch_id": batch.batch_id,
            "gateway_id": batch.gateway_id,
            "initiated_by": batch.initiated_by,
            "notes": batch.notes,
            "static_checks": {
                "all_kyc_verified": static_checks.all_kyc_verified,
                "all_under_cap": static_checks.all_under_cap,
                "cap_limit_inr": static_checks.cap_limit_inr,
                "total_batch_inr": static_checks.total_batch_inr,
            },
            "payouts": payout_summary,
        },
        ensure_ascii=False,
    )
    system_instruction = (
        "You are a stateless payout pre-check reviewer with NO access to historical "
        "incidents, policies, aggregator histories, or cross-batch correlation. "
        "Evaluate only KYC verification and the per-payout INR cap. "
        "When all payouts are KYC-verified and under the cap, assign a low risk_score (5-20) "
        "and state clearly in executive_summary that checks passed without historical memory. "
        "Return JSON matching the schema."
    )

    parsed, (prompt_tok, output_tok, total_tok) = generate_structured(
        model=settings.FAST_MODEL,
        system_instruction=system_instruction,
        prompt=prompt,
        schema_cls=_StatelessCheckOutput,
        thinking_level="LOW",
    )

    reason = parsed.merchant_reason.strip() or "Passed stateless KYC and cap checks (Memory OFF)"
    approved_merchants = [
        MerchantDecision(
            merchant_id=p.merchant_id,
            merchant_name=p.merchant_name,
            amount_inr=p.amount_inr,
            aggregator_id=p.aggregator_id,
            reason=reason,
            cited_evidence_ids=[],
        )
        for p in batch.payouts
    ]
    elapsed_ms = int((perf_counter() - started) * 1000)

    return AuditResponse(
        audit_run_id=run_id,
        batch_id=batch.batch_id,
        gateway_id=batch.gateway_id,
        memory_enabled=False,
        verdict="APPROVE",
        risk_score=max(0, min(100, int(parsed.risk_score))),
        executive_summary=parsed.executive_summary.strip(),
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
            prompt_tokens=prompt_tok,
            output_tokens=output_tok,
            total_tokens=total_tok,
        ),
    )


def _evidence_payload(recalled: list[RecalledEvidence]) -> list[dict[str, Any]]:
    return [
        {
            "evidence_id": item.evidence_id,
            "evidence_type": item.evidence_type,
            "date_label": item.date_label,
            "severity": item.severity,
            "title": item.title,
            "summary": item.summary,
            "relevance_score": item.relevance_score,
        }
        for item in recalled
    ]


def _build_batch_context(
    batch: PayoutBatch,
    signals: dict[str, Any],
    recalled: list[RecalledEvidence],
) -> str:
    return json.dumps(
        {
            "batch": batch.model_dump(),
            "static_checks": signals["static_checks"].model_dump(),
            "aggregator_clusters": signals["aggregator_clusters"],
            "recent_bank_change_ids_under_30d": signals["recent_bank_change_ids"],
            "recalled_evidence": _evidence_payload(recalled),
        },
        ensure_ascii=False,
    )


async def run_memory_audit(
    run_id: str,
    batch: PayoutBatch,
    session: Session,
) -> AuditResponse:
    started = perf_counter()
    settings = get_settings()
    signals = analyze_batch_signals(batch, settings.CAP_LIMIT_INR)
    static_checks = signals["static_checks"]
    recalled, metadata = recall_evidence(session, batch, signals)
    valid_ids: set[str] = metadata["valid_evidence_ids"]
    context_json = _build_batch_context(batch, signals, recalled)

    risk_auditor_sys = (
        "You are MIRA's Risk Auditor persona in an institutional payout risk engine. "
        "Analyze compound exploit patterns: gateway retry/idempotency defects, shared-aggregator "
        "clusters, micro-reversal probes, recent bank account changes (<30 days), and any "
        "recalled HITL-compiled or baseline policies. "
        "Use stance values strictly from: APPROVE, CONDITIONAL_CANARY, HOLD, HOLD_OR_ISOLATE. "
        "Cite ONLY evidence_id values explicitly present in recalled_evidence."
    )
    payments_ops_sys = (
        "You are MIRA's Payments Ops persona in an institutional payout risk engine. "
        "Protect honest independent merchants from unnecessary blanket freezes and weigh "
        "operational impact. When only a subset shares a risky aggregator or recent bank change "
        "(<30 days) matching recalled evidence/policies, recommend CONDITIONAL_CANARY: route "
        "clean merchants via Gateway-A (when batch is on Gateway-B) and hold only the linked subset. "
        "If 100% of merchants are linked to flagged risk, recommend HOLD. If clean with no risk "
        "clusters or matching incidents, recommend APPROVE. "
        "Use stance values strictly from: APPROVE, CONDITIONAL_CANARY, HOLD. "
        "Cite ONLY evidence_id values explicitly present in recalled_evidence."
    )

    auditor_task = asyncio.to_thread(
        generate_structured,
        settings.FAST_MODEL,
        risk_auditor_sys,
        context_json,
        _PersonaOutput,
        settings.FAST_THINKING_LEVEL,
    )
    ops_task = asyncio.to_thread(
        generate_structured,
        settings.FAST_MODEL,
        payments_ops_sys,
        context_json,
        _PersonaOutput,
        settings.FAST_THINKING_LEVEL,
    )
    (auditor_raw, auditor_usage), (ops_raw, ops_usage) = await asyncio.gather(
        auditor_task,
        ops_task,
    )

    auditor_card = PersonaCard(
        stance=auditor_raw.stance.strip().upper(),
        headline=auditor_raw.headline.strip(),
        rationale=auditor_raw.rationale.strip(),
        cited_evidence_ids=_filter_citations(auditor_raw.cited_evidence_ids, valid_ids),
    )
    ops_card = PersonaCard(
        stance=ops_raw.stance.strip().upper(),
        headline=ops_raw.headline.strip(),
        rationale=ops_raw.rationale.strip(),
        cited_evidence_ids=_filter_citations(ops_raw.cited_evidence_ids, valid_ids),
    )

    escalated = (
        static_checks.shared_aggregator_collisions >= 2
        or metadata["incident_count"] >= 2
        or auditor_card.stance != ops_card.stance
        or bool(metadata["has_hitl_policy_match"])
    )
    arbiter_model = settings.ESCALATION_MODEL if escalated else settings.FAST_MODEL

    arbiter_prompt = json.dumps(
        {
            "batch": batch.model_dump(),
            "static_checks": static_checks.model_dump(),
            "aggregator_clusters": signals["aggregator_clusters"],
            "recent_bank_change_ids_under_30d": signals["recent_bank_change_ids"],
            "recalled_evidence": _evidence_payload(recalled),
            "risk_auditor": auditor_card.model_dump(),
            "payments_ops": ops_card.model_dump(),
        },
        ensure_ascii=False,
    )
    arbiter_sys = (
        "You are MIRA's Final Risk Arbiter synthesizing Risk Auditor and Payments Ops reviews "
        "into a binding advisory payout decision. "
        "Rules: "
        "1) Never blanket-freeze clean independent merchants when a clean subset exists: return "
        "CONDITIONAL_CANARY with recommended_clean_gateway='Gateway-A' (for Gateway-B batches) "
        "and put only linked/flagged merchants in held_merchant_ids. "
        "2) Return HOLD when all merchants in the batch belong to flagged/shared risk clusters "
        "(set recommended_clean_gateway=null and include all merchant IDs in held_merchant_ids). "
        "3) Return APPROVE with empty held_merchant_ids when there are no matching incidents, "
        "no aggregator collisions, and no violated HITL policies. "
        "4) Enforce recalled HITL-compiled policies even when merchant IDs or aggregator IDs are "
        "new (e.g., repeated shared-aggregator + <30d bank-change pattern on Gateway-B). "
        "5) Include a merchant_reasons entry for every merchant_id in the batch. "
        "6) Cite ONLY evidence_id values explicitly present in recalled_evidence."
    )

    arbiter_thinking = (
        settings.ESCALATION_THINKING_LEVEL if escalated else settings.FAST_THINKING_LEVEL
    )
    arbiter_raw, arbiter_usage = await asyncio.to_thread(
        generate_structured,
        arbiter_model,
        arbiter_sys,
        arbiter_prompt,
        _ArbiterOutput,
        arbiter_thinking,
    )

    # Reconcile merchant partition and totals strictly from input batch payouts.
    payout_ids = {p.merchant_id for p in batch.payouts}
    reasons_by_id = {
        r.merchant_id: (r.reason.strip(), _filter_citations(r.cited_evidence_ids, valid_ids))
        for r in arbiter_raw.merchant_reasons
    }
    held_id_set = set(arbiter_raw.held_merchant_ids) & payout_ids
    verdict: Verdict = arbiter_raw.verdict

    if verdict == "APPROVE":
        held_id_set = set()
    elif verdict == "HOLD" and not held_id_set:
        held_id_set = set(payout_ids)
    elif verdict == "CONDITIONAL_CANARY":
        if not held_id_set:
            verdict = "APPROVE"
        elif len(held_id_set) == len(payout_ids):
            verdict = "HOLD"

    approved_merchants: list[MerchantDecision] = []
    held_merchants: list[MerchantDecision] = []
    for p in batch.payouts:
        reason_text, cited_ids = reasons_by_id.get(p.merchant_id, ("", []))
        if p.merchant_id in held_id_set:
            if not reason_text:
                reason_text = (
                    f"Flagged on {batch.gateway_id} ({p.aggregator_id}, bank changed "
                    f"{p.bank_changed_days_ago}d ago)"
                )
            held_merchants.append(
                MerchantDecision(
                    merchant_id=p.merchant_id,
                    merchant_name=p.merchant_name,
                    amount_inr=p.amount_inr,
                    aggregator_id=p.aggregator_id,
                    reason=reason_text,
                    cited_evidence_ids=cited_ids,
                )
            )
        else:
            if not reason_text:
                reason_text = "Clean history, independent aggregator, no incident links"
            approved_merchants.append(
                MerchantDecision(
                    merchant_id=p.merchant_id,
                    merchant_name=p.merchant_name,
                    amount_inr=p.amount_inr,
                    aggregator_id=p.aggregator_id,
                    reason=reason_text,
                    cited_evidence_ids=[] if verdict == "APPROVE" else cited_ids,
                )
            )

    if verdict == "APPROVE":
        clean_gateway: Optional[str] = batch.gateway_id
        hitl_required = False
    elif verdict == "HOLD":
        clean_gateway = None if not approved_merchants else (
            arbiter_raw.recommended_clean_gateway
            or ("Gateway-A" if batch.gateway_id == "Gateway-B" else batch.gateway_id)
        )
        hitl_required = True
    else:
        clean_gateway = arbiter_raw.recommended_clean_gateway or (
            "Gateway-A" if batch.gateway_id == "Gateway-B" else batch.gateway_id
        )
        hitl_required = True

    approved_total = sum(m.amount_inr for m in approved_merchants)
    held_total = sum(m.amount_inr for m in held_merchants)

    prompt_tok = auditor_usage[0] + ops_usage[0] + arbiter_usage[0]
    output_tok = auditor_usage[1] + ops_usage[1] + arbiter_usage[1]
    total_tok = auditor_usage[2] + ops_usage[2] + arbiter_usage[2]
    models_used = _dedupe_models([settings.FAST_MODEL, settings.FAST_MODEL, arbiter_model])
    elapsed_ms = int((perf_counter() - started) * 1000)

    return AuditResponse(
        audit_run_id=run_id,
        batch_id=batch.batch_id,
        gateway_id=batch.gateway_id,
        memory_enabled=True,
        verdict=verdict,
        risk_score=max(0, min(100, int(arbiter_raw.risk_score))),
        executive_summary=arbiter_raw.executive_summary.strip(),
        static_checks=static_checks,
        recalled_evidence=recalled,
        persona_audit=PersonaAudit(
            risk_auditor=auditor_card,
            payments_ops=ops_card,
            arbiter_synthesis=arbiter_raw.arbiter_synthesis.strip(),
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
            prompt_tokens=prompt_tok,
            output_tokens=output_tok,
            total_tokens=total_tok,
        ),
    )
