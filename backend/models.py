from collections.abc import Generator
from typing import Optional

from sqlalchemy import Engine
from sqlmodel import Field, Session, SQLModel, create_engine

from backend.config import get_settings


class HistoricalIncident(SQLModel, table=True):
    __tablename__ = "historical_incidents"

    evidence_id: str = Field(primary_key=True)
    date_label: str
    day_offset: int
    gateway_id: Optional[str] = None
    aggregator_id: Optional[str] = None
    severity: str
    title: str
    summary: str
    embedding_json: Optional[str] = None
    created_at: str


class Policy(SQLModel, table=True):
    __tablename__ = "policies"

    policy_id: str = Field(primary_key=True)
    title: str
    rule_summary: str
    trigger_gateway: str
    trigger_action: str
    origin: str
    signed_by: str
    embedding_json: Optional[str] = None
    created_at: str


class AuditRun(SQLModel, table=True):
    __tablename__ = "audit_runs"

    audit_run_id: str = Field(primary_key=True)
    batch_id: str
    gateway_id: str
    memory_enabled: bool
    verdict: str
    risk_score: int
    request_json: str
    response_json: str
    override_action: Optional[str] = None
    override_rationale: Optional[str] = None
    signed_by: Optional[str] = None
    created_at: str


def _create_engine(database_url: str) -> Engine:
    connect_args = {"check_same_thread": False} if database_url.startswith("sqlite") else {}
    return create_engine(database_url, connect_args=connect_args)


engine: Engine = _create_engine(get_settings().DATABASE_URL)


def init_db() -> None:
    SQLModel.metadata.create_all(engine)


def get_session() -> Generator[Session, None, None]:
    with Session(engine) as session:
        yield session
