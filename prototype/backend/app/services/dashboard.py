"""Aggregate statistics for the SOC dashboard overview."""

from typing import Any

from app.database import get_connection
from app.services.evidence import verify_chain_through

BREAKDOWN_LABELS = {
    "decoy_credential": ("Decoy Credential Access", "green"),
    "decoy_db_credential": ("Fake DB Credential Access", "green"),
    "canary_file": ("Canary File Access", "cyan"),
    "decoy_config": ("Synthetic Config Read", "cyan"),
    "decoy_admin": ("Decoy Admin Probe", "green"),
    "decoy_endpoint": ("Decoy Endpoint Interaction", "cyan"),
}


def get_dashboard_stats() -> dict[str, Any]:
    """Return live dashboard KPIs computed strictly from local SQLite records."""
    with get_connection() as connection:
        total_events = connection.execute(
            "SELECT COUNT(*) AS cnt FROM security_events"
        ).fetchone()["cnt"]

        active_incidents = connection.execute(
            """
            SELECT COUNT(*) AS cnt FROM incidents
            WHERE status IN ('New', 'Under Investigation', 'Escalated', 'open')
            """
        ).fetchone()["cnt"]

        total_incidents = connection.execute(
            "SELECT COUNT(*) AS cnt FROM incidents"
        ).fetchone()["cnt"]

        triggered_credentials = connection.execute(
            """
            SELECT COUNT(DISTINCT credential_id) AS cnt
            FROM security_events
            WHERE credential_id IS NOT NULL
            """
        ).fetchone()["cnt"]

        total_decoys = connection.execute(
            "SELECT COUNT(*) AS cnt FROM deception_resources"
        ).fetchone()["cnt"]

        active_decoys = connection.execute(
            "SELECT COUNT(*) AS cnt FROM deception_resources WHERE active = 1"
        ).fetchone()["cnt"]

        total_resources = connection.execute(
            "SELECT COUNT(*) AS cnt FROM company_resources"
        ).fetchone()["cnt"]

        total_journeys = connection.execute(
            "SELECT COUNT(DISTINCT journey_id) AS cnt FROM security_events WHERE journey_id IS NOT NULL"
        ).fetchone()["cnt"]

        latest_event = connection.execute(
            "SELECT id FROM security_events ORDER BY id DESC LIMIT 1"
        ).fetchone()
        if latest_event is None:
            integrity_status = "No Events Yet"
        else:
            verification = verify_chain_through(connection, latest_event["id"])
            if verification["valid"]:
                integrity_status = f"Verified ({total_events} / {total_events})"
            else:
                integrity_status = (
                    f"Mismatch at Event {verification['failed_event_id']}"
                )

        breakdown_rows = connection.execute(
            """
            SELECT resource_type, COUNT(*) AS cnt
            FROM security_events
            GROUP BY resource_type
            ORDER BY cnt DESC, resource_type ASC
            """
        ).fetchall()

        activity_breakdown = [
            {
                "label": BREAKDOWN_LABELS.get(
                    row["resource_type"],
                    (row["resource_type"].replace("_", " ").title(), "cyan"),
                )[0],
                "count": row["cnt"],
                "tone": BREAKDOWN_LABELS.get(row["resource_type"], ("", "cyan"))[1],
            }
            for row in breakdown_rows
        ]

        return {
            "totalEvents": total_events,
            "activeIncidents": active_incidents,
            "triggeredDecoyCredentials": triggered_credentials,
            "evidenceIntegrityStatus": integrity_status,
            "activityBreakdown": activity_breakdown,
            "totalIncidents": total_incidents,
            "totalDecoys": total_decoys,
            "activeDecoys": active_decoys,
            "totalResources": total_resources,
            "totalJourneys": total_journeys,
            "syntheticNotice": "Metrics reflect isolated local synthetic demo telemetry only.",
        }
