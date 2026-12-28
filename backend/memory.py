import json
import logging
import re
from collections import Counter
from time import perf_counter
from typing import Any

import numpy as np
from google import genai
from google.genai import types
from sqlmodel import Session, select

from backend.config import get_settings
from backend.models import HistoricalIncident, Policy
from backend.schemas import PayoutBatch, RecalledEvidence, StaticChecks

logger = logging.getLogger(__name__)

_client_cache: dict[tuple[str, str], genai.Client] = {}
_KEY_PATTERN = re.compile(r"(AIza[0-9A-Za-z\-_]{10,}|(?:api_?key|key)=[^&\s'\"]+)")


def scrub_error_message(exc: Exception) -> str:
    msg = str(exc) or exc.__class__.__name__
    key = get_settings().GEMINI_API_KEY.strip()
    if key:
        msg = msg.replace(key, "[REDACTED]")
    msg = _KEY_PATTERN.sub("[REDACTED]", msg)
    return msg[:300]


def get_genai_client() -> genai.Client:
    settings = get_settings()
    api_key = settings.GEMINI_API_KEY.strip()
    api_version = settings.GEMINI_API_VERSION.strip() or "v1"
    cache_key = (api_key, api_version)
    client = _client_cache.get(cache_key)
    if client is None:
        kwargs: dict[str, Any] = {
            "http_options": types.HttpOptions(api_version=api_version),
        }
        if api_key:
            kwargs["api_key"] = api_key
        client = genai.Client(**kwargs)
        _client_cache[cache_key] = client
    return client


def embed_text(text: str) -> list[float]:
    settings = get_settings()
    client = get_genai_client()
    response = client.models.embed_content(
        model=settings.EMBEDDING_MODEL,
        contents=text,
    )
    embeddings = getattr(response, "embeddings", None)
    if not embeddings or not getattr(embeddings[0], "values", None):
        raise RuntimeError("Embedding response did not include vector values.")
    return [float(v) for v in embeddings[0].values]


def _incident_embed_text(inc: HistoricalIncident) -> str:
    parts = [
        f"{inc.evidence_id} ({inc.date_label}): {inc.title}.",
        inc.summary,
        f"Severity: {inc.severity}.",
    ]
    if inc.gateway_id:
        parts.append(f"Gateway: {inc.gateway_id}.")
    if inc.aggregator_id:
        parts.append(f"Aggregator: {inc.aggregator_id}.")
    return " ".join(parts)


def policy_embed_text(title: str, rule_summary: str, trigger_gateway: str, trigger_action: str) -> str:
    return f"{title}. {rule_summary} Gateway: {trigger_gateway}. Action: {trigger_action}."


def ensure_embeddings(session: Session) -> int:
    incidents = session.exec(
        select(HistoricalIncident).where(HistoricalIncident.embedding_json.is_(None))
    ).all()
    policies = session.exec(
        select(Policy).where(Policy.embedding_json.is_(None))
    ).all()
    if not incidents and not policies:
        return 0

    embedded_count = 0
    for inc in incidents:
        try:
            vec = embed_text(_incident_embed_text(inc))
            inc.embedding_json = json.dumps(vec)
            session.add(inc)
            embedded_count += 1
        except Exception as exc:
            logger.warning(
                "Skipping embedding for %s: %s",
                inc.evidence_id,
                scrub_error_message(exc),
            )

    for pol in policies:
        try:
            vec = embed_text(
                policy_embed_text(
                    pol.title,
                    pol.rule_summary,
                    pol.trigger_gateway,
                    pol.trigger_action,
                )
            )
            pol.embedding_json = json.dumps(vec)
            session.add(pol)
            embedded_count += 1
        except Exception as exc:
            logger.warning(
                "Skipping embedding for %s: %s",
                pol.policy_id,
                scrub_error_message(exc),
            )

    if embedded_count:
        session.commit()
    return embedded_count


def analyze_batch_signals(batch: PayoutBatch, cap_limit_inr: int) -> dict[str, Any]:
    payouts = batch.payouts
    agg_counts = Counter(p.aggregator_id for p in payouts)
    aggregator_clusters = {
        agg: [p.merchant_id for p in payouts if p.aggregator_id == agg]
        for agg, count in agg_counts.items()
        if count >= 2
    }
    collisions = sum(len(ids) for ids in aggregator_clusters.values())
    recent_bank_change_ids = [p.merchant_id for p in payouts if p.bank_changed_days_ago < 30]
    static_checks = StaticChecks(
        all_kyc_verified=all(p.kyc_verified for p in payouts),
        all_under_cap=all(p.amount_inr < cap_limit_inr for p in payouts),
        cap_limit_inr=cap_limit_inr,
        total_batch_inr=sum(p.amount_inr for p in payouts),
        shared_aggregator_collisions=collisions,
    )
    return {
        "static_checks": static_checks,
        "aggregator_clusters": aggregator_clusters,
        "recent_bank_change_ids": recent_bank_change_ids,
    }


def _cosine_similarity(vec_a: list[float], vec_b: list[float]) -> float:
    a = np.asarray(vec_a, dtype=np.float64)
    b = np.asarray(vec_b, dtype=np.float64)
    if a.shape != b.shape or a.size == 0:
        return 0.0
    denom = float(np.linalg.norm(a) * np.linalg.norm(b))
    if denom == 0.0:
        return 0.0
    score = float(np.dot(a, b) / denom)
    return round(max(0.0, min(1.0, score)), 4)


def _build_batch_query(batch: PayoutBatch, signals: dict[str, Any]) -> str:
    clusters: dict[str, list[str]] = signals["aggregator_clusters"]
    recent_ids: set[str] = set(signals["recent_bank_change_ids"])

    parts = [
        f"Payout batch {batch.batch_id} on {batch.gateway_id}.",
        f"Initiated by: {batch.initiated_by}. Notes: {batch.notes}.",
        f"Total merchants: {len(batch.payouts)}.",
    ]
    if clusters:
        cluster_desc = "; ".join(
            f"{agg} shared by {len(mids)} merchants ({', '.join(mids)})"
            for agg, mids in clusters.items()
        )
        parts.append(f"Shared aggregator clusters: {cluster_desc}.")
    else:
        parts.append("Shared aggregator clusters: none (all independent aggregators).")

    recent_payouts = [p for p in batch.payouts if p.merchant_id in recent_ids]
    if recent_payouts:
        recent_desc = "; ".join(
            f"{p.merchant_id} ({p.category}, INR {p.amount_inr}, bank changed {p.bank_changed_days_ago}d ago, {p.aggregator_id})"
            for p in recent_payouts
        )
        parts.append(
            f"Recent settlement bank changes within 30 days ({len(recent_payouts)} merchants): {recent_desc}."
        )
    else:
        parts.append("Recent settlement bank changes within 30 days: none.")
    return " ".join(parts)


def recall_evidence(
    session: Session,
    batch: PayoutBatch,
    signals: dict[str, Any],
) -> tuple[list[RecalledEvidence], dict[str, Any]]:
    started = perf_counter()
    ensure_embeddings(session)

    batch_aggs = {p.aggregator_id for p in batch.payouts}
    clusters: dict[str, list[str]] = signals["aggregator_clusters"]
    recent_ids: list[str] = signals["recent_bank_change_ids"]
    has_batch_anomalies = bool(clusters or recent_ids)

    all_incidents = session.exec(select(HistoricalIncident)).all()
    candidate_incidents = [
        inc
        for inc in all_incidents
        if inc.gateway_id is None
        or inc.gateway_id == batch.gateway_id
        or (inc.aggregator_id is not None and inc.aggregator_id in batch_aggs)
    ]

    all_policies = session.exec(select(Policy)).all()
    candidate_policies = [
        pol
        for pol in all_policies
        if pol.trigger_gateway in ("ALL", batch.gateway_id)
        or (pol.origin == "hitl_compiled" and has_batch_anomalies)
    ]

    query_text = _build_batch_query(batch, signals)
    query_vec: list[float] | None = None
    if candidate_incidents or candidate_policies:
        query_vec = embed_text(query_text)

    scored_incidents: list[tuple[int, RecalledEvidence]] = []
    for inc in candidate_incidents:
        score = 0.0
        if query_vec is not None and inc.embedding_json:
            score = _cosine_similarity(query_vec, json.loads(inc.embedding_json))
        scored_incidents.append(
            (
                inc.day_offset,
                RecalledEvidence(
                    evidence_id=inc.evidence_id,
                    evidence_type="incident",
                    date_label=inc.date_label,
                    title=inc.title,
                    summary=inc.summary,
                    severity=inc.severity,  # type: ignore[arg-type]
                    relevance_score=score,
                ),
            )
        )
    scored_incidents.sort(key=lambda item: item[0])

    scored_policies: list[tuple[float, bool, RecalledEvidence]] = []
    for pol in candidate_policies:
        score = 0.0
        if query_vec is not None and pol.embedding_json:
            score = _cosine_similarity(query_vec, json.loads(pol.embedding_json))
        is_hitl = pol.origin == "hitl_compiled"
        gateway_match = pol.trigger_gateway in ("ALL", batch.gateway_id)
        # Keep matching HITL policies on anomalous batches; filter low-relevance baseline policies.
        if is_hitl and (gateway_match and has_batch_anomalies):
            include = True
        elif is_hitl and score >= 0.60:
            include = True
        elif not is_hitl and gateway_match and (score >= 0.45 or bool(candidate_incidents)):
            include = True
        else:
            include = False

        if include:
            scored_policies.append(
                (
                    score,
                    is_hitl,
                    RecalledEvidence(
                        evidence_id=pol.policy_id,
                        evidence_type="policy",
                        date_label="HITL Policy" if is_hitl else "Baseline Policy",
                        title=pol.title,
                        summary=pol.rule_summary,
                        severity="HIGH" if is_hitl else "MEDIUM",
                        relevance_score=score,
                    ),
                )
            )
    scored_policies.sort(key=lambda item: item[0], reverse=True)

    recalled: list[RecalledEvidence] = [item[1] for item in scored_incidents] + [
        item[2] for item in scored_policies
    ]
    matched_hitl_ids = [item[2].evidence_id for item in scored_policies if item[1]]
    elapsed_ms = int((perf_counter() - started) * 1000)

    metadata: dict[str, Any] = {
        "has_hitl_policy_match": bool(matched_hitl_ids),
        "matched_hitl_policy_ids": matched_hitl_ids,
        "incident_count": len(scored_incidents),
        "valid_evidence_ids": {item.evidence_id for item in recalled},
        "embedding_latency_ms": elapsed_ms,
    }
    return recalled, metadata
