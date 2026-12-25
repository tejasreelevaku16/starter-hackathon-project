"""Credential journey correlation and timeline reconstruction."""

import uuid
from typing import Any

from app.database import get_connection

ANALYST_NOTICE = (
    "Observed steps represent directly logged synthetic telemetry. Inferred connections "
    "reflect deterministic resource/credential correlation rules only and do not prove "
    "credential extraction, data exfiltration, or that events share the same attacker."
)


def resolve_journey_assignment(
    connection: Any,
    *,
    resource_id: str,
    credential_id: str | None,
    requested_journey_id: str | None,
) -> tuple[str | None, str, str, str]:
    """Return (journey_id, association_type, association_source, reason)."""
    if requested_journey_id:
        return (
            requested_journey_id,
            "observed",
            "explicit_journey_id",
            "Event explicitly supplied this credential journey identifier.",
        )

    # Check if credential_id already belongs to an existing journey.
    if credential_id is not None:
        existing = connection.execute(
            """
            SELECT journey_id FROM security_events
            WHERE credential_id = ? AND journey_id IS NOT NULL
            ORDER BY id ASC LIMIT 1
            """,
            (credential_id,),
        ).fetchone()
        if existing is not None:
            return (
                existing["journey_id"],
                "observed",
                "credential_id_match",
                f"Matched existing journey via decoy credential identifier '{credential_id}'.",
            )

        # Check if a resource bound to this credential previously started a journey.
        bound_resources = connection.execute(
            """
            SELECT resource_id FROM decoy_resource_bindings
            WHERE credential_id = ?
            """,
            (credential_id,),
        ).fetchall()
        for bound in bound_resources:
            prior = connection.execute(
                """
                SELECT journey_id FROM security_events
                WHERE resource_id = ? AND journey_id IS NOT NULL
                ORDER BY id ASC LIMIT 1
                """,
                (bound["resource_id"],),
            ).fetchone()
            if prior is not None:
                return (
                    prior["journey_id"],
                    "inferred",
                    "resource_credential_binding",
                    (
                        f"Inferred link: synthetic resource '{bound['resource_id']}' contains "
                        f"placeholder identifier '{credential_id}'. Does not prove extraction or same actor."
                    ),
                )

        return (
            str(uuid.uuid4()),
            "observed",
            "initial_decoy_event",
            f"Initialized a new stable journey for decoy credential '{credential_id}'.",
        )

    # No credential_id directly present — check if this resource binds to a decoy credential.
    bindings = connection.execute(
        """
        SELECT credential_id FROM decoy_resource_bindings
        WHERE resource_id = ?
        ORDER BY credential_id ASC
        """,
        (resource_id,),
    ).fetchall()
    if bindings:
        bound_cred_id = bindings[0]["credential_id"]
        existing = connection.execute(
            """
            SELECT journey_id FROM security_events
            WHERE (credential_id = ? OR resource_id = ?) AND journey_id IS NOT NULL
            ORDER BY id ASC LIMIT 1
            """,
            (bound_cred_id, resource_id),
        ).fetchone()
        if existing is not None:
            return (
                existing["journey_id"],
                "inferred",
                "resource_credential_binding",
                (
                    f"Inferred link: resource '{resource_id}' is bound to decoy credential "
                    f"'{bound_cred_id}' in the deception registry. Does not prove extraction."
                ),
            )
        return (
            str(uuid.uuid4()),
            "observed",
            "initial_bound_resource_event",
            (
                f"Initialized journey on bound synthetic resource '{resource_id}' "
                f"(references decoy credential '{bound_cred_id}')."
            ),
        )

    return (None, "observed", "unlinked_event", "Event is not linked to a credential journey.")


def _build_journey_payload(connection: Any, journey_id: str) -> dict[str, Any] | None:
    event_rows = connection.execute(
        """
        SELECT * FROM security_events
        WHERE journey_id = ?
        ORDER BY occurred_at ASC, id ASC
        """,
        (journey_id,),
    ).fetchall()
    if not event_rows:
        return None

    events = [dict(row) for row in event_rows]
    link_rows = connection.execute(
        """
        SELECT event_id, credential_id, association_type, association_source, reason
        FROM event_journey_links
        WHERE journey_id = ?
        """,
        (journey_id,),
    ).fetchall()
    links_by_event = {row["event_id"]: dict(row) for row in link_rows}

    # Resolve primary credential_id and human-readable label.
    primary_credential_id = next(
        (e["credential_id"] for e in events if e.get("credential_id")), None
    )
    if primary_credential_id is None:
        for ev in events:
            bound = connection.execute(
                """
                SELECT credential_id FROM decoy_resource_bindings
                WHERE resource_id = ? ORDER BY credential_id LIMIT 1
                """,
                (ev["resource_id"],),
            ).fetchone()
            if bound is not None:
                primary_credential_id = bound["credential_id"]
                break

    credential_label = "Synthetic Decoy Journey"
    if primary_credential_id:
        cred_row = connection.execute(
            "SELECT name FROM decoy_credentials WHERE id = ?",
            (primary_credential_id,),
        ).fetchone()
        if cred_row:
            credential_label = f"{primary_credential_id} ({cred_row['name']})"
        else:
            credential_label = primary_credential_id

    event_ids = [e["id"] for e in events]
    placeholders = ",".join("?" for _ in event_ids)
    incident_row = connection.execute(
        f"""
        SELECT id FROM incidents
        WHERE event_id IN ({placeholders})
        ORDER BY id DESC LIMIT 1
        """,
        event_ids,
    ).fetchone()
    related_incident_id = f"INC-{incident_row['id']}" if incident_row else None

    actor_label = next(
        (e["actor_label"] for e in events if e.get("actor_label")),
        "Not provided",
    )

    observed_events: list[dict[str, Any]] = []
    inferred_connections: list[dict[str, Any]] = []
    steps: list[dict[str, Any]] = []

    for idx, ev in enumerate(events):
        link = links_by_event.get(ev["id"], {})
        assoc_type = link.get("association_type", "observed")
        assoc_source = link.get("association_source", "stored_journey_id")
        assoc_reason = link.get(
            "reason",
            "Event shares this journey_id in append-only event storage.",
        )

        observed_events.append(ev)
        if assoc_type == "inferred":
            prior_id = events[idx - 1]["id"] if idx > 0 else None
            inferred_connections.append(
                {
                    "from_event_id": prior_id,
                    "to_event_id": ev["id"],
                    "association_source": assoc_source,
                    "reason": assoc_reason,
                    "kind": "inferred",
                }
            )
            steps.append(
                {
                    "stepNumber": len(steps) + 1,
                    "title": f"Inferred Correlation to Event {ev['id']}",
                    "kind": "inferred",
                    "eventId": f"CORR-{prior_id or 'INIT'}-{ev['id']}",
                    "timestamp": ev["occurred_at"],
                    "resourceName": ev["resource_id"],
                    "resource": ev["resource_id"],
                    "relationshipLabel": f"Inferred ({assoc_source})",
                    "relationshipToNext": "Precedes directly logged telemetry",
                    "associationSource": assoc_source,
                    "description": assoc_reason,
                }
            )

        steps.append(
            {
                "stepNumber": len(steps) + 1,
                "title": ev["event_type"].replace("_", " ").title(),
                "kind": "observed",
                "eventId": f"EVT-{ev['id']}",
                "timestamp": ev["occurred_at"],
                "resourceName": ev["resource_id"],
                "resource": f"{ev['resource_type']}: {ev['resource_id']}",
                "relationshipLabel": f"Observed ({assoc_source})",
                "relationshipToNext": (
                    "Followed by next correlated event"
                    if idx < len(events) - 1
                    else "Latest recorded event in journey"
                ),
                "associationSource": assoc_source,
                "description": ev["detection_reason"]
                or f"Observed synthetic event '{ev['event_type']}' on '{ev['resource_id']}'.",
            }
        )

    return {
        "id": journey_id,
        "journey_id": journey_id,
        "credential_id": primary_credential_id,
        "credentialLabel": credential_label,
        "relatedIncidentId": related_incident_id or "None yet",
        "sourceIp": actor_label,
        "event_count": len(events),
        "events": events,
        "observed_events": observed_events,
        "inferred_connections": inferred_connections,
        "steps": steps,
        "analyst_notice": ANALYST_NOTICE,
    }


def get_journey_detail(journey_id: str) -> dict[str, Any] | None:
    """Return full chronological journey reconstruction for one journey ID."""
    with get_connection() as connection:
        return _build_journey_payload(connection, journey_id)


def list_journeys(limit: int = 100) -> list[dict[str, Any]]:
    """List reconstructed credential journeys ordered by most recent event."""
    with get_connection() as connection:
        rows = connection.execute(
            """
            SELECT journey_id, MAX(id) AS latest_event_id
            FROM security_events
            WHERE journey_id IS NOT NULL
            GROUP BY journey_id
            ORDER BY latest_event_id DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
        journeys: list[dict[str, Any]] = []
        for row in rows:
            payload = _build_journey_payload(connection, row["journey_id"])
            if payload is not None:
                journeys.append(payload)
        return journeys
