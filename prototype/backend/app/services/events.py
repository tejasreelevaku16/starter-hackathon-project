"""Security event recording and retrieval."""

from datetime import datetime, timezone
from typing import Any

from app.database import get_connection
from app.detection import evaluate_detection_rules
from app.models import DecoyCredential
from app.services.evidence import calculate_event_hash
from app.services.journeys import resolve_journey_assignment


class UnknownDecoyCredential(ValueError):
    """Raised when an event refers to a decoy not registered by this app."""


class InactiveDecoyResource(ValueError):
    """Raised when an event targets a deactivated synthetic decoy."""


def _event_dict(row: Any) -> dict[str, Any]:
    return {key: row[key] for key in row.keys()}


def record_event(event_input: dict[str, Any]) -> dict[str, Any]:
    """Persist one synthetic event, its detection, journey link, and chain hash."""
    with get_connection() as connection:
        connection.execute("BEGIN IMMEDIATE")
        resource_type = event_input["resource_type"]
        resource_id = event_input["resource_id"]
        credential_id = event_input.get("credential_id")
        credential: DecoyCredential | None = None
        resource_active = True

        # Validate the target resource in deception_resources (or legacy decoy_credentials).
        resource_row = connection.execute(
            "SELECT id, resource_type, active FROM deception_resources WHERE id = ?",
            (resource_id,),
        ).fetchone()
        if resource_row is None:
            legacy_row = connection.execute(
                "SELECT id, resource_type, active FROM decoy_credentials WHERE id = ?",
                (resource_id,),
            ).fetchone()
            if legacy_row is None:
                raise UnknownDecoyCredential(
                    f"resource_id '{resource_id}' must identify a registered synthetic decoy."
                )
            resource_active = bool(legacy_row["active"])
        else:
            resource_active = bool(resource_row["active"])

        if not resource_active:
            raise InactiveDecoyResource(
                f"Decoy resource '{resource_id}' is inactive and cannot accept new events."
            )

        # Validate credential_id when supplied.
        if credential_id is not None:
            if resource_type == "decoy_credential" and resource_id != credential_id:
                raise ValueError(
                    "credential_id must match resource_id when resource_type is decoy_credential."
                )
            row = connection.execute(
                "SELECT * FROM decoy_credentials WHERE id = ?",
                (credential_id,),
            ).fetchone()
            if row is None:
                raise UnknownDecoyCredential(
                    "credential_id must identify a planted synthetic decoy."
                )
            if not bool(row["active"]):
                raise InactiveDecoyResource(
                    f"Decoy credential '{credential_id}' is inactive and cannot accept new events."
                )
            credential = DecoyCredential(
                id=row["id"],
                name=row["name"],
                resource_type=row["resource_type"],
                description=row["description"],
                active=bool(row["active"]),
                planted_at=datetime.fromisoformat(row["planted_at"].replace("Z", "+00:00")),
            )

        # Count related prior events for deterministic repeated-interaction detection.
        actor_label = event_input.get("actor_label")
        related_clauses = ["resource_id = ?"]
        related_params: list[Any] = [resource_id]
        if credential_id is not None:
            related_clauses.append("credential_id = ?")
            related_params.append(credential_id)
        if actor_label is not None:
            related_clauses.append("actor_label = ?")
            related_params.append(actor_label)
        related_row = connection.execute(
            f"SELECT COUNT(*) AS cnt FROM security_events WHERE {' OR '.join(related_clauses)}",
            related_params,
        ).fetchone()
        recent_related_count = related_row["cnt"] if related_row else 0

        detection = evaluate_detection_rules(
            resource_type=resource_type,
            resource_id=resource_id,
            credential=credential,
            resource_active=resource_active,
            recent_related_count=recent_related_count,
        )

        journey_id, assoc_type, assoc_source, assoc_reason = resolve_journey_assignment(
            connection,
            resource_id=resource_id,
            credential_id=credential_id,
            requested_journey_id=event_input.get("journey_id"),
        )

        occurred_at = datetime.now(timezone.utc).isoformat(timespec="microseconds")
        previous = connection.execute(
            "SELECT integrity_hash FROM security_events ORDER BY id DESC LIMIT 1"
        ).fetchone()
        previous_hash = previous["integrity_hash"] if previous else None
        event_data = {
            "event_type": event_input["event_type"],
            "resource_type": resource_type,
            "resource_id": resource_id,
            "credential_id": credential_id,
            "journey_id": journey_id,
            "actor_label": actor_label,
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

        if journey_id is not None:
            connection.execute(
                """
                INSERT INTO event_journey_links (
                    journey_id, event_id, credential_id,
                    association_type, association_source, reason, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    journey_id,
                    event_id,
                    credential_id,
                    assoc_type,
                    assoc_source,
                    assoc_reason,
                    occurred_at,
                ),
            )

        if detection.incident_title and detection.incident_summary:
            connection.execute(
                """
                INSERT INTO incidents (
                    event_id, title, summary, severity, confidence, status, created_at
                ) VALUES (?, ?, ?, ?, ?, 'New', ?)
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


def list_events(
    limit: int = 100,
    offset: int = 0,
    *,
    event_type: str | None = None,
    resource_type: str | None = None,
    severity: str | None = None,
    journey_id: str | None = None,
    credential_id: str | None = None,
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []
    if event_type is not None:
        clauses.append("event_type = ?")
        params.append(event_type)
    if resource_type is not None:
        clauses.append("resource_type = ?")
        params.append(resource_type)
    if severity is not None:
        clauses.append("LOWER(severity) = LOWER(?)")
        params.append(severity)
    if journey_id is not None:
        clauses.append("journey_id = ?")
        params.append(journey_id)
    if credential_id is not None:
        clauses.append("credential_id = ?")
        params.append(credential_id)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    params.extend([limit, offset])
    with get_connection() as connection:
        rows = connection.execute(
            f"SELECT * FROM security_events {where_sql} ORDER BY id DESC LIMIT ? OFFSET ?",
            params,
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
            "SELECT * FROM security_events WHERE journey_id = ? ORDER BY occurred_at ASC, id ASC",
            (journey_id,),
        ).fetchall()
        return [_event_dict(row) for row in rows]
