"""Security event recording and retrieval."""

import uuid
from datetime import datetime, timezone
from typing import Any

from app.database import get_connection
from app.detection import detect_interaction
from app.models import DecoyCredential
from app.services.evidence import calculate_event_hash


class UnknownDecoyCredential(ValueError):
    """Raised when an event refers to a credential not planted by this app."""


def _event_dict(row: Any) -> dict[str, Any]:
    return {key: row[key] for key in row.keys()}


def record_event(event_input: dict[str, Any]) -> dict[str, Any]:
    """Persist one synthetic event, its detection, and the next chain link."""
    with get_connection() as connection:
        connection.execute("BEGIN IMMEDIATE")
        credential = None
        credential_id = event_input.get("credential_id")
        if credential_id is not None:
            if (
                event_input["resource_type"] != "decoy_credential"
                or event_input["resource_id"] != credential_id
            ):
                raise ValueError(
                    "credential_id must match a decoy_credential resource_id."
                )
            row = connection.execute(
                "SELECT * FROM decoy_credentials WHERE id = ?",
                (credential_id,),
            ).fetchone()
            if row is None:
                raise UnknownDecoyCredential(
                    "credential_id must identify a planted synthetic decoy."
                )
            credential = DecoyCredential(
                id=row["id"],
                name=row["name"],
                resource_type=row["resource_type"],
                description=row["description"],
                active=bool(row["active"]),
                planted_at=datetime.fromisoformat(row["planted_at"].replace("Z", "+00:00")),
            )

        detection = detect_interaction(credential)
        journey_id = event_input.get("journey_id")
        if credential is not None and journey_id is None:
            journey_id = str(uuid.uuid4())
        occurred_at = datetime.now(timezone.utc).isoformat(timespec="microseconds")
        previous = connection.execute(
            "SELECT integrity_hash FROM security_events ORDER BY id DESC LIMIT 1"
        ).fetchone()
        previous_hash = previous["integrity_hash"] if previous else None
        event_data = {
            "event_type": event_input["event_type"],
            "resource_type": event_input["resource_type"],
            "resource_id": event_input["resource_id"],
            "credential_id": credential_id,
            "journey_id": journey_id,
            "actor_label": event_input.get("actor_label"),
            "occurred_at": occurred_at,
            "severity": detection.severity,
            "confidence": detection.confidence,
            "detection_reason": detection.reason,
        }
        integrity_hash = calculate_event_hash(event_data, previous_hash)
        cursor = connection.execute(
            """
            INSERT INTO security_events (
                event_type, resource_type, resource_id, credential_id,
                journey_id, actor_label, occurred_at, severity, confidence,
                detection_reason, previous_hash, integrity_hash
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                event_data["event_type"],
                event_data["resource_type"],
                event_data["resource_id"],
                credential_id,
                journey_id,
                event_data["actor_label"],
                occurred_at,
                detection.severity,
                detection.confidence,
                detection.reason,
                previous_hash,
                integrity_hash,
            ),
        )
        event_id = cursor.lastrowid
        if detection.incident_title and detection.incident_summary:
            connection.execute(
                """
                INSERT INTO incidents (
                    event_id, title, summary, severity, confidence, created_at
                ) VALUES (?, ?, ?, ?, ?, ?)
                """,
                (
                    event_id,
                    detection.incident_title,
                    detection.incident_summary,
                    detection.severity,
                    detection.confidence,
                    occurred_at,
                ),
            )
        row = connection.execute(
            "SELECT * FROM security_events WHERE id = ?",
            (event_id,),
        ).fetchone()
        return _event_dict(row)


def list_events(limit: int, offset: int) -> list[dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT * FROM security_events ORDER BY id DESC LIMIT ? OFFSET ?",
            (limit, offset),
        ).fetchall()
        return [_event_dict(row) for row in rows]


def get_event(event_id: int) -> dict[str, Any] | None:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM security_events WHERE id = ?",
            (event_id,),
        ).fetchone()
        return _event_dict(row) if row else None


def get_journey_events(journey_id: str) -> list[dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            "SELECT * FROM security_events WHERE journey_id = ? ORDER BY id",
            (journey_id,),
        ).fetchall()
        return [_event_dict(row) for row in rows]
