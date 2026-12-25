"""Security event recording and retrieval."""

from datetime import datetime, timedelta, timezone
from typing import Any

from app.config import settings
from app.database import get_connection
from app.detection import evaluate_detection_rules
from app.models import DecoyCredential
from app.services.evidence import calculate_event_hash
from app.services.journeys import resolve_journey_assignment

_EVENT_SELECT_SQL = """
    SELECT
        e.*,
        d.rule_id AS rule_id,
        d.base_rule_id AS base_rule_id,
        d.repeated_activity AS repeated_activity,
        d.repeat_dimension AS repeat_dimension,
        d.repeat_count AS repeat_count,
        d.window_minutes AS detection_window_minutes
    FROM security_events e
    LEFT JOIN event_detections d ON d.event_id = e.id
"""


class UnknownDecoyCredential(ValueError):
    """Raised when an event refers to a decoy not registered by this app."""


class InactiveDecoyResource(ValueError):
    """Raised when an event targets a deactivated synthetic decoy."""


class ResourceTypeMismatch(ValueError):
    """Raised when submitted resource_type does not match the registered decoy."""


def _parse_utc(timestamp: str) -> datetime:
    parsed = datetime.fromisoformat(timestamp.replace("Z", "+00:00"))
    if parsed.tzinfo is None:
        return parsed.replace(tzinfo=timezone.utc)
    return parsed.astimezone(timezone.utc)


def _count_recent_matches(
    connection: Any,
    column: str,
    value: str | None,
    window_start: datetime,
) -> int:
    if value is None:
        return 0
    # Column name is strictly selected by internal callers, never user input.
    if column not in ("resource_id", "credential_id", "actor_label"):
        raise ValueError("Unsupported match dimension.")
    rows = connection.execute(
        f"SELECT occurred_at FROM security_events WHERE {column} = ?",
        (value,),
    ).fetchall()
    return sum(1 for row in rows if _parse_utc(row["occurred_at"]) >= window_start)


def _event_dict(row: Any) -> dict[str, Any]:
    data = {key: row[key] for key in row.keys()}
    data["repeated_activity"] = bool(data.get("repeated_activity") or False)
    return data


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
            registered_type = (
                "decoy_db_credential"
                if legacy_row["resource_type"] == "db_credential"
                else "decoy_credential"
            )
            resource_active = bool(legacy_row["active"])
        else:
            registered_type = resource_row["resource_type"]
            resource_active = bool(resource_row["active"])

        if not resource_active:
            raise InactiveDecoyResource(
                f"Decoy resource '{resource_id}' is inactive and cannot accept new events."
            )

        if resource_type != registered_type:
            raise ResourceTypeMismatch(
                f"resource_type '{resource_type}' does not match registered type "
                f"'{registered_type}' for decoy '{resource_id}'."
            )

        # Validate credential_id when supplied.
        if credential_id is not None:
            if resource_type == "decoy_credential" and resource_id != credential_id:
                raise ValueError(
                    "credential_id must match resource_id when resource_type is decoy_credential."
                )
            if resource_type == "decoy_db_credential" and resource_id != credential_id:
                raise ValueError(
                    "credential_id must match resource_id when resource_type is decoy_db_credential."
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
                planted_at=_parse_utc(row["planted_at"]),
            )

        now_dt = datetime.now(timezone.utc)
        window_minutes = settings.repeated_activity_window_minutes
        window_start = now_dt - timedelta(minutes=window_minutes)
        actor_label = event_input.get("actor_label")

        # Count resource, credential, and actor matches separately within the UTC window.
        resource_count = _count_recent_matches(
            connection, "resource_id", resource_id, window_start
        )
        credential_count = _count_recent_matches(
            connection, "credential_id", credential_id, window_start
        )
        actor_count = _count_recent_matches(
            connection, "actor_label", actor_label, window_start
        )

        detection = evaluate_detection_rules(
            resource_type=resource_type,
            resource_id=resource_id,
            credential=credential,
            resource_active=resource_active,
            resource_count=resource_count,
            credential_count=credential_count,
            actor_count=actor_count,
            repeat_threshold=settings.repeated_activity_threshold,
            window_minutes=window_minutes,
        )

        journey_id, assoc_type, assoc_source, assoc_reason = resolve_journey_assignment(
            connection,
            resource_id=resource_id,
            credential_id=credential_id,
            requested_journey_id=event_input.get("journey_id"),
        )

        occurred_at = now_dt.isoformat(timespec="microseconds")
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

        if detection.rule_id is not None:
            connection.execute(
                """
                INSERT INTO event_detections (
                    event_id, rule_id, base_rule_id, repeated_activity,
                    repeat_dimension, repeat_count, window_minutes,
                    severity, confidence, reason, created_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    event_id,
                    detection.rule_id,
                    detection.base_rule_id or detection.rule_id,
                    1 if detection.repeated_activity else 0,
                    detection.repeat_dimension,
                    detection.repeat_count,
                    detection.window_minutes,
                    detection.severity,
                    detection.confidence,
                    detection.reason,
                    occurred_at,
                ),
            )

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
            existing_incident = connection.execute(
                "SELECT 1 FROM incidents WHERE event_id = ?",
                (event_id,),
            ).fetchone()
            if existing_incident is None:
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
            f"{_EVENT_SELECT_SQL} WHERE e.id = ?",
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
    rule_id: str | None = None,
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []
    if event_type is not None:
        clauses.append("e.event_type = ?")
        params.append(event_type)
    if resource_type is not None:
        clauses.append("e.resource_type = ?")
        params.append(resource_type)
    if severity is not None:
        clauses.append("LOWER(e.severity) = LOWER(?)")
        params.append(severity)
    if journey_id is not None:
        clauses.append("e.journey_id = ?")
        params.append(journey_id)
    if credential_id is not None:
        clauses.append("e.credential_id = ?")
        params.append(credential_id)
    if rule_id is not None:
        clauses.append("(d.rule_id = ? OR d.base_rule_id = ?)")
        params.extend([rule_id, rule_id])

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    params.extend([limit, offset])
    with get_connection() as connection:
        rows = connection.execute(
            f"{_EVENT_SELECT_SQL} {where_sql} ORDER BY e.id DESC LIMIT ? OFFSET ?",
            params,
        ).fetchall()
        return [_event_dict(row) for row in rows]


def get_event(event_id: int) -> dict[str, Any] | None:
    with get_connection() as connection:
        row = connection.execute(
            f"{_EVENT_SELECT_SQL} WHERE e.id = ?",
            (event_id,),
        ).fetchone()
        return _event_dict(row) if row else None


def get_journey_events(journey_id: str) -> list[dict[str, Any]]:
    with get_connection() as connection:
        rows = connection.execute(
            f"{_EVENT_SELECT_SQL} WHERE e.journey_id = ? ORDER BY e.occurred_at ASC, e.id ASC",
            (journey_id,),
        ).fetchall()
        return [_event_dict(row) for row in rows]
