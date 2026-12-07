"""Canonical event hashing and append-only evidence-chain verification."""

import hashlib
import json
import sqlite3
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
                "message": f"Hash-chain link failed at event {row['id']}.",
            }
        expected_hash = calculate_event_hash(event_data, stored_previous_hash)
        if event_data["integrity_hash"] != expected_hash:
            return {
                "event_id": event_id,
                "valid": False,
                "verified_through_event_id": row["id"] - 1 or None,
                "message": f"Event integrity hash failed at event {row['id']}.",
            }
        expected_previous_hash = event_data["integrity_hash"]

    if not rows or rows[-1]["id"] != event_id:
        return {
            "event_id": event_id,
            "valid": False,
            "verified_through_event_id": rows[-1]["id"] if rows else None,
            "message": "Event was not found in the evidence chain.",
        }
    return {
        "event_id": event_id,
        "valid": True,
        "verified_through_event_id": event_id,
        "message": "Event and preceding evidence-chain links verified.",
    }
