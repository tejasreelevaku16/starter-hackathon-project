"""Canonical event hashing and append-only evidence-chain verification."""

import hashlib
import json
import sqlite3
from datetime import datetime, timezone
from typing import Any


HASHED_EVENT_FIELDS = (
    "event_type",
    "resource_type",
    "resource_id",
    "credential_id",
    "journey_id",
    "actor_label",
    "occurred_at",
    "severity",
    "confidence",
    "detection_reason",
)

LIMITATION_NOTICE = (
    "SHA-256 hash chaining supports tamper-evident integrity checking of stored records, "
    "but is not a complete legal chain-of-custody system."
)


def calculate_event_hash(
    event_data: dict[str, Any],
    previous_hash: str | None,
) -> str:
    """Hash a stable JSON representation of event data and its chain link."""
    payload = {
        "event": {field: event_data[field] for field in HASHED_EVENT_FIELDS},
        "previous_hash": previous_hash,
    }
    canonical = json.dumps(payload, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()


def verify_chain_through(
    connection: sqlite3.Connection,
    event_id: int,
) -> dict[str, Any]:
    """Verify every stored event hash from the first event through event_id."""
    rows = connection.execute(
        "SELECT * FROM security_events WHERE id <= ? ORDER BY id",
        (event_id,),
    ).fetchall()
    expected_previous_hash: str | None = None
    for row in rows:
        event_data = dict(row)
        stored_previous_hash = event_data["previous_hash"]
        if stored_previous_hash != expected_previous_hash:
            return {
                "event_id": event_id,
                "valid": False,
                "verified_through_event_id": row["id"] - 1 or None,
                "failed_event_id": row["id"],
                "message": f"Hash-chain link failed at event {row['id']}.",
                "limitation_notice": LIMITATION_NOTICE,
            }
        expected_hash = calculate_event_hash(event_data, stored_previous_hash)
        if event_data["integrity_hash"] != expected_hash:
            return {
                "event_id": event_id,
                "valid": False,
                "verified_through_event_id": row["id"] - 1 or None,
                "failed_event_id": row["id"],
                "message": f"Event integrity hash failed at event {row['id']}.",
                "limitation_notice": LIMITATION_NOTICE,
            }
        expected_previous_hash = event_data["integrity_hash"]

    if not rows or rows[-1]["id"] != event_id:
        return {
            "event_id": event_id,
            "valid": False,
            "verified_through_event_id": rows[-1]["id"] if rows else None,
            "failed_event_id": event_id,
            "message": "Event was not found in the evidence chain.",
            "limitation_notice": LIMITATION_NOTICE,
        }
    return {
        "event_id": event_id,
        "valid": True,
        "verified_through_event_id": event_id,
        "failed_event_id": None,
        "message": "Event and preceding evidence-chain links verified.",
        "limitation_notice": LIMITATION_NOTICE,
    }


def list_evidence_records(connection: sqlite3.Connection) -> list[dict[str, Any]]:
    """Return all events with live hash-chain verification formatted for the UI."""
    rows = connection.execute(
        "SELECT * FROM security_events ORDER BY id ASC"
    ).fetchall()
    incident_rows = connection.execute(
        "SELECT id, event_id FROM incidents"
    ).fetchall()
    incident_by_event = {r["event_id"]: r["id"] for r in incident_rows}
    checked_at = datetime.now(timezone.utc).isoformat(timespec="microseconds")
    expected_previous_hash: str | None = None
    chain_broken_at: int | None = None
    records: list[dict[str, Any]] = []

    for row in rows:
        event_data = dict(row)
        failure_reason: str | None = None
        if event_data["previous_hash"] != expected_previous_hash:
            failure_reason = f"Hash-chain link mismatch at event {row['id']}."
            if chain_broken_at is None:
                chain_broken_at = row["id"]
        else:
            expected_hash = calculate_event_hash(
                event_data, event_data["previous_hash"]
            )
            if event_data["integrity_hash"] != expected_hash:
                failure_reason = f"Event integrity hash mismatch at event {row['id']}."
                if chain_broken_at is None:
                    chain_broken_at = row["id"]
            elif chain_broken_at is not None:
                failure_reason = (
                    f"Preceding chain link failed earlier at event {chain_broken_at}."
                )

        inc_id = incident_by_event.get(row["id"])
        records.append(
            {
                "id": f"EVD-{row['id']}",
                "rawEventId": row["id"],
                "relatedEventId": f"EVT-{row['id']}",
                "relatedIncidentId": f"INC-{inc_id}" if inc_id is not None else None,
                "related_incident_id": inc_id,
                "eventTimestamp": row["occurred_at"],
                "eventType": row["event_type"],
                "targetResource": row["resource_id"],
                "sha256Hash": row["integrity_hash"],
                "previousEventHash": event_data["previous_hash"] or ("0" * 64),
                "verificationStatus": "Verified" if failure_reason is None else "Failed",
                "verificationSource": "backend_hash_chain",
                "checkedAt": checked_at,
                "failureReason": failure_reason,
            }
        )
        expected_previous_hash = event_data["integrity_hash"]

    return records


def build_evidence_manifest(
    connection: sqlite3.Connection,
    incident_id: int | None = None,
) -> dict[str, Any]:
    """Generate a deterministic JSON evidence manifest with SHA-256 digest."""
    if incident_id is not None:
        inc = connection.execute(
            "SELECT event_id FROM incidents WHERE id = ?",
            (incident_id,),
        ).fetchone()
        if inc is None:
            return {}
        ev = connection.execute(
            "SELECT journey_id FROM security_events WHERE id = ?",
            (inc["event_id"],),
        ).fetchone()
        if ev and ev["journey_id"]:
            rows = connection.execute(
                "SELECT * FROM security_events WHERE journey_id = ? ORDER BY id ASC",
                (ev["journey_id"],),
            ).fetchall()
        else:
            rows = connection.execute(
                "SELECT * FROM security_events WHERE id = ? ORDER BY id ASC",
                (inc["event_id"],),
            ).fetchall()
    else:
        rows = connection.execute(
            "SELECT * FROM security_events ORDER BY id ASC"
        ).fetchall()

    entries = [
        {
            "event_id": row["id"],
            "event_type": row["event_type"],
            "resource_type": row["resource_type"],
            "resource_id": row["resource_id"],
            "credential_id": row["credential_id"],
            "journey_id": row["journey_id"],
            "occurred_at": row["occurred_at"],
            "previous_hash": row["previous_hash"],
            "integrity_hash": row["integrity_hash"],
        }
        for row in rows
    ]

    latest_event_id = entries[-1]["event_id"] if entries else None
    chain_verification = (
        verify_chain_through(connection, latest_event_id)
        if latest_event_id is not None
        else {
            "event_id": 0,
            "valid": True,
            "verified_through_event_id": None,
            "failed_event_id": None,
            "message": "No security events recorded yet.",
            "limitation_notice": LIMITATION_NOTICE,
        }
    )

    canonical_entries = json.dumps(entries, sort_keys=True, separators=(",", ":"))
    manifest_digest = hashlib.sha256(canonical_entries.encode("utf-8")).hexdigest()

    return {
        "generated_at": datetime.now(timezone.utc).isoformat(timespec="microseconds"),
        "incident_id": incident_id,
        "event_count": len(entries),
        "chain_valid": chain_verification["valid"],
        "chain_verification": chain_verification,
        "manifest_sha256": manifest_digest,
        "entries": entries,
        "limitation_notice": LIMITATION_NOTICE,
    }
