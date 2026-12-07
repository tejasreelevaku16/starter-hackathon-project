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
    )


settings = load_settings()
