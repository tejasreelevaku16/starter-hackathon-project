"""Incident management, analyst notes, simulated containment, and decoy credential retrieval."""

from datetime import datetime, timezone
from typing import Any

from app.database import get_connection
from app.services.evidence import build_evidence_manifest, verify_chain_through
from app.services.journeys import _build_journey_payload

DEFAULT_CONTAINMENT_SUMMARIES = {
    "deactivate_synthetic_decoy": (
        "Simulated containment: deactivated synthetic decoy resource in local SQLite registry. "
        "No real credentials, accounts, or systems were affected."
    ),
    "flag_synthetic_session": (
        "Simulated containment: flagged fictional actor/session label for analyst review. "
        "No real IP addresses or network rules were modified."
    ),
    "quarantine_demo_resource": (
        "Simulated containment: recorded demo resource quarantine action. "
        "No real files, endpoints, or hosts were changed."
    ),
    "document_triage_hold": (
        "Simulated containment: placed incident on documented analyst triage hold."
    ),
}


def _hydrate_incident(
    connection: Any,
    row: Any,
    include_timeline: bool = False,
) -> dict[str, Any]:
    incident = dict(row)
    primary_event = connection.execute(
        "SELECT * FROM security_events WHERE id = ?",
        (incident["event_id"],),
    ).fetchone()

    journey_id = primary_event["journey_id"] if primary_event else None
    credential_id = primary_event["credential_id"] if primary_event else None
    incident["journey_id"] = journey_id
    incident["decoy_credential_id"] = credential_id
    incident["event_type"] = primary_event["event_type"] if primary_event else None
    incident["resource_id"] = primary_event["resource_id"] if primary_event else None
    incident["actor_label"] = primary_event["actor_label"] if primary_event else None
    incident["evidence_id"] = f"EVD-{primary_event['id']}" if primary_event else None

    if primary_event is not None:
        res_row = connection.execute(
            "SELECT name FROM deception_resources WHERE id = ?",
            (primary_event["resource_id"],),
        ).fetchone()
        incident["resource_name"] = res_row["name"] if res_row else None
    else:
        incident["resource_name"] = None

    detection_row = connection.execute(
        """
        SELECT rule_id, base_rule_id
        FROM event_detections
        WHERE event_id = ?
        """,
        (incident["event_id"],),
    ).fetchone()
    incident["rule_id"] = detection_row["rule_id"] if detection_row else None
    incident["base_rule_id"] = detection_row["base_rule_id"] if detection_row else None

    if journey_id:
        timeline_rows = connection.execute(
            """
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
            WHERE e.journey_id = ?
            ORDER BY e.occurred_at ASC, e.id ASC
            """,
            (journey_id,),
        ).fetchall()
    elif primary_event is not None:
        single_row = connection.execute(
            """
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
            WHERE e.id = ?
            """,
            (incident["event_id"],),
        ).fetchone()
        timeline_rows = [single_row] if single_row else []
    else:
        timeline_rows = []

    incident["related_event_ids"] = [r["id"] for r in timeline_rows]
    if incident["related_event_ids"]:
        placeholders = ",".join("?" for _ in incident["related_event_ids"])
        rel_inc_rows = connection.execute(
            f"""
            SELECT id FROM incidents
            WHERE event_id IN ({placeholders})
            ORDER BY id ASC
            """,
            incident["related_event_ids"],
        ).fetchall()
        incident["related_incident_ids"] = [r["id"] for r in rel_inc_rows]
    else:
        incident["related_incident_ids"] = [incident["id"]]

    note_rows = connection.execute(
        """
        SELECT id, incident_id, author, note, created_at
        FROM incident_notes
        WHERE incident_id = ?
        ORDER BY id DESC
        """,
        (incident["id"],),
    ).fetchall()
    incident["notes"] = [dict(n) for n in note_rows]

    action_rows = connection.execute(
        """
        SELECT id, incident_id, action_type, target_id, summary, simulated, performed_at
        FROM containment_actions
        WHERE incident_id = ?
        ORDER BY id DESC
        """,
        (incident["id"],),
    ).fetchall()
    incident["containment_actions"] = [
        {**dict(a), "simulated": bool(a["simulated"])} for a in action_rows
    ]

    if include_timeline:
        incident["timeline"] = [
            {**dict(r), "repeated_activity": bool(r["repeated_activity"] or False)}
            for r in timeline_rows
        ]
        if timeline_rows:
            latest_id = timeline_rows[-1]["id"]
            incident["evidence_verification"] = verify_chain_through(
                connection, latest_id
            )
        else:
            incident["evidence_verification"] = None

    return incident


def list_incidents(
    limit: int = 100,
    offset: int = 0,
    *,
    status: str | None = None,
    severity: str | None = None,
) -> list[dict[str, Any]]:
    clauses: list[str] = []
    params: list[Any] = []
    if status is not None:
        clauses.append("LOWER(status) = LOWER(?)")
        params.append(status)
    if severity is not None:
        clauses.append("LOWER(severity) = LOWER(?)")
        params.append(severity)

    where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
    params.extend([limit, offset])
    with get_connection() as connection:
        rows = connection.execute(
            f"SELECT * FROM incidents {where_sql} ORDER BY id DESC LIMIT ? OFFSET ?",
            params,
        ).fetchall()
        return [_hydrate_incident(connection, row) for row in rows]


def get_incident(incident_id: int, include_timeline: bool = True) -> dict[str, Any] | None:
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM incidents WHERE id = ?",
            (incident_id,),
        ).fetchone()
        if row is None:
            return None
        return _hydrate_incident(connection, row, include_timeline=include_timeline)


def update_incident(
    incident_id: int,
    *,
    status: str | None = None,
    analyst_note: str | None = None,
    author: str | None = None,
) -> dict[str, Any] | None:
    """Update incident status and optionally append a persisted analyst note."""
    with get_connection() as connection:
        existing = connection.execute(
            "SELECT * FROM incidents WHERE id = ?",
            (incident_id,),
        ).fetchone()
        if existing is None:
            return None

        if status is not None:
            connection.execute(
                "UPDATE incidents SET status = ? WHERE id = ?",
                (status, incident_id),
            )

        if analyst_note and analyst_note.strip():
            created_at = datetime.now(timezone.utc).isoformat(timespec="microseconds")
            connection.execute(
                """
                INSERT INTO incident_notes (incident_id, author, note, created_at)
                VALUES (?, ?, ?, ?)
                """,
                (
                    incident_id,
                    author or "SOC Analyst (Demo)",
                    analyst_note.strip(),
                    created_at,
                ),
            )

        row = connection.execute(
            "SELECT * FROM incidents WHERE id = ?",
            (incident_id,),
        ).fetchone()
        return _hydrate_incident(connection, row, include_timeline=True)


def add_incident_note(
    incident_id: int,
    *,
    author: str,
    note: str,
) -> dict[str, Any] | None:
    with get_connection() as connection:
        existing = connection.execute(
            "SELECT id FROM incidents WHERE id = ?",
            (incident_id,),
        ).fetchone()
        if existing is None:
            return None
        created_at = datetime.now(timezone.utc).isoformat(timespec="microseconds")
        cursor = connection.execute(
            """
            INSERT INTO incident_notes (incident_id, author, note, created_at)
            VALUES (?, ?, ?, ?)
            """,
            (incident_id, author, note.strip(), created_at),
        )
        row = connection.execute(
            "SELECT id, incident_id, author, note, created_at FROM incident_notes WHERE id = ?",
            (cursor.lastrowid,),
        ).fetchone()
        return dict(row)


def record_containment_action(
    incident_id: int,
    *,
    action_type: str,
    target_id: str | None = None,
    summary: str | None = None,
) -> dict[str, Any] | None:
    """Record a simulated demo-only containment action.

    Only modifies synthetic decoy state in SQLite when action_type is
    'deactivate_synthetic_decoy'. Never touches real IPs, credentials, or OS config.
    """
    with get_connection() as connection:
        existing = connection.execute(
            "SELECT id FROM incidents WHERE id = ?",
            (incident_id,),
        ).fetchone()
        if existing is None:
            return None

        resolved_summary = summary or DEFAULT_CONTAINMENT_SUMMARIES.get(
            action_type, "Simulated demo containment action recorded."
        )
        if action_type == "deactivate_synthetic_decoy" and target_id:
            decoy_exists = connection.execute(
                "SELECT id FROM deception_resources WHERE id = ?",
                (target_id,),
            ).fetchone()
            if decoy_exists is None:
                raise ValueError(
                    f"Target synthetic decoy '{target_id}' is not registered."
                )
            connection.execute(
                "UPDATE deception_resources SET active = 0 WHERE id = ?",
                (target_id,),
            )
            connection.execute(
                "UPDATE decoy_credentials SET active = 0 WHERE id = ?",
                (target_id,),
            )
            if summary is None:
                resolved_summary = (
                    f"Simulated containment: deactivated synthetic decoy '{target_id}' "
                    "in local SQLite registry only."
                )

        performed_at = datetime.now(timezone.utc).isoformat(timespec="microseconds")
        cursor = connection.execute(
            """
            INSERT INTO containment_actions (
                incident_id, action_type, target_id, summary, simulated, performed_at
            ) VALUES (?, ?, ?, ?, 1, ?)
            """,
            (incident_id, action_type, target_id, resolved_summary, performed_at),
        )
        row = connection.execute(
            """
            SELECT id, incident_id, action_type, target_id, summary, simulated, performed_at
            FROM containment_actions
            WHERE id = ?
            """,
            (cursor.lastrowid,),
        ).fetchone()
        return {**dict(row), "simulated": bool(row["simulated"])}


def export_incident_bundle(incident_id: int) -> dict[str, Any] | None:
    """Export an incident, timeline, journey, notes, containment actions, and evidence manifest."""
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM incidents WHERE id = ?",
            (incident_id,),
        ).fetchone()
        if row is None:
            return None
        incident = _hydrate_incident(connection, row, include_timeline=True)
        manifest = build_evidence_manifest(connection, incident_id=incident_id)
        journey = (
            _build_journey_payload(connection, incident["journey_id"])
            if incident.get("journey_id")
            else None
        )
        return {
            "export_format": "trust_labyrinth_incident_json_v1",
            "exported_at": datetime.now(timezone.utc).isoformat(timespec="microseconds"),
            "safety_notice": (
                "All records in this export are synthetic demonstration artifacts. "
                "No real credentials or personal data are included. "
                "SHA-256 hash chaining supports tamper-evident integrity checking, "
                "not a complete legal chain-of-custody system."
            ),
            "incident": incident,
            "journey": journey,
            "observed_vs_inferred": {
                "observed_events": journey["observed_events"] if journey else incident.get("timeline", []),
                "inferred_connections": journey["inferred_connections"] if journey else [],
                "inferred_actor_correlations": journey["inferred_actor_correlations"] if journey else [],
            },
            "evidence_manifest": manifest,
        }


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
