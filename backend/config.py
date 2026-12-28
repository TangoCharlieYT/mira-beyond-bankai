from functools import lru_cache
from pathlib import Path

from pydantic import field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    GEMINI_API_KEY: str = ""
    FAST_MODEL: str = "gemini-4-helium"
    ESCALATION_MODEL: str = "gemini-4-carbon"
    EMBEDDING_MODEL: str = "gemini-embedding-001"
    FAST_THINKING_LEVEL: str = "MEDIUM"
    ESCALATION_THINKING_LEVEL: str = "LOW"
    GEMINI_API_VERSION: str = "v1"
    DATABASE_URL: str = "sqlite:///./mira.db"
    PORT: int = 8080
    CAP_LIMIT_INR: int = 200000

    @field_validator("DATABASE_URL")
    @classmethod
    def resolve_default_sqlite_path(cls, value: str) -> str:
        if value == "sqlite:///./mira.db":
            db_path = (BACKEND_DIR / "mira.db").resolve()
            return f"sqlite:///{db_path.as_posix()}"
        return value


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
