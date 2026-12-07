"""Incident and synthetic decoy credential retrieval."""

from typing import Any

from app.database import get_connection


def list_incidents(limit: int, offset: int) -> list[dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT * FROM incidents ORDER BY id DESC LIMIT ? OFFSET ?",
            (limit, offset),
        ).fetchall()
        return [dict(row) for row in rows]


def get_incident(incident_id: int) -> dict[str, Any] | None:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM incidents WHERE id = ?",
            (incident_id,),
        ).fetchone()
        return dict(row) if row else None


def list_decoy_credentials() -> list[dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT id, name, resource_type, description, active, planted_at
            FROM decoy_credentials
            ORDER BY id
            """
        ).fetchall()
        return [
            {**dict(row), "active": bool(row["active"])}
            for row in rows
        ]
