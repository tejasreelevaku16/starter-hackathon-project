"""SQLite connection management and idempotent schema initialization."""

import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Generator

from app.config import settings


def get_database_path() -> Path:
    """Return the configured SQLite file path."""
    return settings.database_path


@contextmanager
def get_connection() -> Generator[sqlite3.Connection, None, None]:
    """Open one SQLite connection and commit or roll back its transaction."""
    database_path = get_database_path()
    database_path.parent.mkdir(parents=True, exist_ok=True)
    connection = sqlite3.connect(database_path, timeout=5)
    connection.row_factory = sqlite3.Row
    connection.execute("PRAGMA foreign_keys = ON")
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def initialize_database() -> None:
    """Create the local schema and seed clearly synthetic decoy resources."""
    with get_connection() as connection:
        connection.executescript(
            """
            CREATE TABLE IF NOT EXISTS decoy_credentials (
                id TEXT PRIMARY KEY,
                name TEXT NOT NULL,
                resource_type TEXT NOT NULL,
                description TEXT NOT NULL,
                active INTEGER NOT NULL DEFAULT 1,
                planted_at TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS security_events (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_type TEXT NOT NULL,
                resource_type TEXT NOT NULL,
                resource_id TEXT NOT NULL,
                credential_id TEXT REFERENCES decoy_credentials(id),
                journey_id TEXT,
                actor_label TEXT,
                occurred_at TEXT NOT NULL,
                severity TEXT NOT NULL,
                confidence REAL NOT NULL,
                detection_reason TEXT,
                previous_hash TEXT,
                integrity_hash TEXT NOT NULL
            );

            CREATE TABLE IF NOT EXISTS incidents (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                event_id INTEGER NOT NULL UNIQUE REFERENCES security_events(id),
                title TEXT NOT NULL,
                summary TEXT NOT NULL,
                severity TEXT NOT NULL,
                confidence REAL NOT NULL,
                status TEXT NOT NULL DEFAULT 'open',
                created_at TEXT NOT NULL
            );

            CREATE TRIGGER IF NOT EXISTS prevent_security_event_update
            BEFORE UPDATE ON security_events
            BEGIN
                SELECT RAISE(ABORT, 'security events are append-only');
            END;

            CREATE TRIGGER IF NOT EXISTS prevent_security_event_delete
            BEFORE DELETE ON security_events
            BEGIN
                SELECT RAISE(ABORT, 'security events are append-only');
            END;
            """
        )
        connection.executemany(
            """
            INSERT OR IGNORE INTO decoy_credentials
                (id, name, resource_type, description, active, planted_at)
            VALUES (?, ?, ?, ?, 1, strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
            """,
            [
                (
                    "decoy-api-credential-001",
                    "Finance integration API decoy",
                    "api_credential",
                    "Synthetic planted decoy identifier; contains no usable API secret.",
                ),
                (
                    "decoy-admin-credential-001",
                    "Admin portal credential decoy",
                    "admin_credential",
                    "Synthetic planted decoy identifier; contains no usable password.",
                ),
            ],
        )
