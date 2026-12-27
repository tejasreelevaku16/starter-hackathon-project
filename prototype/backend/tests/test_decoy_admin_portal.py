"""Tests for the synthetic Decoy Admin Login Portal event contract.

Uses isolated temporary SQLite databases only; trust_labyrinth.db is never modified.
"""

import json

import pytest
from pydantic import ValidationError

from app import database
from app.routes.events import create_event, read_event
from app.routes.evidence import verify_evidence_by_path
from app.routes.incidents import export_incident, read_incidents
from app.schemas import EventCreate


@pytest.fixture
def isolated_db(tmp_path, monkeypatch):
    database_path = tmp_path / "test-decoy-portal.db"
    monkeypatch.setattr(database, "get_database_path", lambda: database_path)
    database.initialize_database()
    return database_path


def test_decoy_admin_portal_event_triggers_rule_incident_and_chain(isolated_db):
    sentinel_password = "SUPER_SECRET_SENTINEL_NEVER_STORED_123!"

    # Exact payload structure sent by DecoyAdminPortalPage via recordSecurityEvent().
    event = create_event(
        EventCreate(
            event_type="decoy_admin_login_attempt",
            resource_type="decoy_admin",
            resource_id="decoy-admin-portal-001",
            actor_label="aarav.sharma",
        )
    )

    saved = read_event(event["id"])
    assert saved["resource_type"] == "decoy_admin"
    assert saved["resource_id"] == "decoy-admin-portal-001"
    assert saved["event_type"] == "decoy_admin_login_attempt"
    assert saved["rule_id"] == "RULE-DECOY-ADMIN-001"
    assert saved["base_rule_id"] == "RULE-DECOY-ADMIN-001"
    assert saved["severity"] == "high"
    assert saved["confidence"] == pytest.approx(0.90)
    assert saved["actor_label"] == "aarav.sharma"

    incidents = read_incidents()
    assert len(incidents) == 1
    assert incidents[0]["event_id"] == saved["id"]
    assert incidents[0]["event_type"] == "decoy_admin_login_attempt"
    assert incidents[0]["resource_id"] == "decoy-admin-portal-001"
    assert incidents[0]["resource_name"] == "Fake internal admin portal"
    assert incidents[0]["actor_label"] == "aarav.sharma"
    assert incidents[0]["evidence_id"] == f"EVD-{saved['id']}"
    assert incidents[0]["rule_id"] == "RULE-DECOY-ADMIN-001"
    assert incidents[0]["title"] == "Decoy admin portal interaction"
    assert incidents[0]["status"] == "New"
    # No credential or resource binding exists for standalone admin portal probe.
    assert incidents[0]["journey_id"] is None

    verification = verify_evidence_by_path(saved["id"])
    assert verification["valid"] is True
    assert verification["verified_through_event_id"] == saved["id"]

    # Confirm no password value exists in database records or JSON export.
    bundle = export_incident(incidents[0]["id"])
    assert sentinel_password not in json.dumps(bundle)
    with database.get_connection() as connection:
        all_rows = connection.execute("SELECT * FROM security_events").fetchall()
        assert sentinel_password not in json.dumps([dict(r) for r in all_rows])


def test_decoy_admin_portal_rejects_password_field_in_payload():
    with pytest.raises(ValidationError):
        EventCreate.model_validate(
            {
                "event_type": "decoy_admin_login_attempt",
                "resource_type": "decoy_admin",
                "resource_id": "decoy-admin-portal-001",
                "actor_label": "demo-user",
                "password": "must-never-be-accepted",
            }
        )


def test_multiple_decoy_admin_attempts_escalate_and_preserve_chain(isolated_db):
    sentinel_passwords = ["DEMO_PW_ONE!", "DEMO_PW_TWO!", "DEMO_PW_THREE!"]
    created_events = []
    for actor in ("demo.visitor.1", "demo.visitor.2", "demo.visitor.3"):
        created_events.append(
            create_event(
                EventCreate(
                    event_type="decoy_admin_login_attempt",
                    resource_type="decoy_admin",
                    resource_id="decoy-admin-portal-001",
                    actor_label=actor,
                )
            )
        )

    # First two attempts fire RULE-DECOY-ADMIN-001 (high); 3rd escalates to critical.
    assert created_events[0]["rule_id"] == "RULE-DECOY-ADMIN-001"
    assert created_events[0]["severity"] == "high"
    assert created_events[1]["rule_id"] == "RULE-DECOY-ADMIN-001"
    assert created_events[1]["severity"] == "high"
    assert (
        created_events[2]["rule_id"]
        == "RULE-DECOY-ADMIN-001+RULE-REPEATED-ACTIVITY-001"
    )
    assert created_events[2]["severity"] == "critical"
    assert created_events[2]["repeat_dimension"] == "resource"
    assert created_events[2]["repeat_count"] == 3

    # All 3 incidents visible with intact resource metadata and evidence linkage.
    incidents = read_incidents()
    assert len(incidents) == 3
    assert all(i["resource_name"] == "Fake internal admin portal" for i in incidents)
    assert all(i["evidence_id"].startswith("EVD-") for i in incidents)

    # Hash chain valid through the 3rd event.
    verification = verify_evidence_by_path(created_events[2]["id"])
    assert verification["valid"] is True
    assert verification["verified_through_event_id"] == created_events[2]["id"]

    # Confirm zero sentinel passwords anywhere in DB or exported report.
    exported = export_incident(incidents[0]["id"])
    serialized_export = json.dumps(exported)
    with database.get_connection() as connection:
        serialized_db = json.dumps(
            [dict(r) for r in connection.execute("SELECT * FROM security_events").fetchall()]
        )
    for pw in sentinel_passwords:
        assert pw not in serialized_export
        assert pw not in serialized_db
