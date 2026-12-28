import logging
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
from backend.memory import ensure_embeddings, scrub_error_message
from backend.models import AuditRun, HistoricalIncident, Policy, get_session, init_db
from backend.orchestrator import run_memory_audit, run_stateless_audit
from backend.policy_compiler import compile_override_policy
from backend.schemas import (
    AuditRequest,
    AuditResponse,
    HealthResponse,
    OverrideRequest,
    OverrideResponse,
    OverrideTelemetry,
    PoliciesResponse,
    PolicyRecord,
    ResetResponse,
    ScenariosResponse,
)
from backend.seed import SCENARIOS, seed_database

logger = logging.getLogger(__name__)
FRONTEND_DIST = Path(__file__).resolve().parent.parent / "frontend" / "dist"


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    with Session(models.engine) as session:
        seed_database(session)
        try:
            ensure_embeddings(session)
        except Exception as exc:
            logger.warning("Startup embedding warm-up skipped: %s", scrub_error_message(exc))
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
async def audit(
    payload: AuditRequest,
    session: Session = Depends(get_session),
) -> AuditResponse:
    run_id = f"RUN-{uuid4().hex[:6]}"
    try:
        if not payload.memory_enabled:
            response = run_stateless_audit(run_id, payload.batch)
        else:
            response = await run_memory_audit(run_id, payload.batch, session)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail=f"Upstream model error: {scrub_error_message(exc)}",
        ) from exc

    session.add(
        AuditRun(
            audit_run_id=run_id,
            batch_id=payload.batch.batch_id,
            gateway_id=payload.batch.gateway_id,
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
    started = perf_counter()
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
        try:
            compiled_policy, telemetry = compile_override_policy(session, run, payload)
        except HTTPException:
            session.rollback()
            raise
        except Exception as exc:
            session.rollback()
            raise HTTPException(
                status_code=502,
                detail=f"Upstream model error: {scrub_error_message(exc)}",
            ) from exc
    else:
        elapsed_ms = int((perf_counter() - started) * 1000)
        telemetry = OverrideTelemetry(
            models_used=[],
            latency_ms=elapsed_ms,
            total_tokens=0,
        )

    session.commit()
    return OverrideResponse(
        audit_run_id=payload.audit_run_id,
        override_action=payload.override_action,
        audit_logged=True,
        signed_by=payload.signed_by,
        compiled_policy=compiled_policy,
        telemetry=telemetry,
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
