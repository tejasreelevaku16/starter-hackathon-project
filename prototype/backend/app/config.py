"""Environment-backed settings for the local Trust Labyrinth API."""

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

load_dotenv()

BACKEND_ROOT = Path(__file__).resolve().parents[1]


@dataclass(frozen=True)
class Settings:
    app_name: str
    database_path: Path
    cors_origins: tuple[str, ...]
    repeated_activity_window_minutes: int = 60
    repeated_activity_threshold: int = 3
    actor_correlation_window_minutes: int = 60


def _load_positive_int(name: str, default: int) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw.strip())
    except ValueError:
        return default
    return value if value >= 1 else default


def load_settings() -> Settings:
    """Load configuration while keeping the database local by default."""
    database_path = Path(
        os.getenv("DATABASE_PATH", str(BACKEND_ROOT / "trust_labyrinth.db"))
    ).expanduser()
    origins = os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    )
    return Settings(
        app_name=os.getenv("APP_NAME", "Trust Labyrinth API"),
        database_path=database_path,
        cors_origins=tuple(origin.strip() for origin in origins.split(",") if origin.strip()),
        repeated_activity_window_minutes=_load_positive_int(
            "REPEATED_ACTIVITY_WINDOW_MINUTES", 60
        ),
        repeated_activity_threshold=max(
            _load_positive_int("REPEATED_ACTIVITY_THRESHOLD", 3), 2
        ),
        actor_correlation_window_minutes=_load_positive_int(
            "ACTOR_CORRELATION_WINDOW_MINUTES", 60
        ),
    )


settings = load_settings()
