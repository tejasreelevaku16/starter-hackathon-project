"""Member 2 audit tests: full 13-step E2E workflow, gap detection, and edge cases.

Uses isolated temporary SQLite databases only; trust_labyrinth.db is never modified.
"""

from datetime import datetime, timedelta, timezone

import pytest
from fastapi import HTTPException

from app import config, database
from app.routes.decoys import patch_decoy_status, read_decoy
from app.routes.events import create_event, read_event, read_events
from app.routes.evidence import (
    read_evidence_detail,
    read_evidence_list,
    read_evidence_manifest,
    verify_evidence_by_path,
)
from app.routes.incidents import (
    create_containment_action,
    create_incident_note,
    export_incident,
    patch_incident,
    read_incident,
    read_incidents,
)
from app.routes.journeys import read_journey
from app.schemas import (
    ContainmentActionCreate,
    DecoyResourceStatusUpdate,
    EventCreate,
    IncidentNoteCreate,
    IncidentUpdate,
)
from app.services import journeys as journeys_service
from app.services.evidence import calculate_event_hash


@pytest.fixture
def isolated_db(tmp_path, monkeypatch):
    database_path = tmp_path / "test-member2-audit.db"
    monkeypatch.setattr(database, "get_database_path", lambda: database_path)
    database.initialize_database()
    return database_path


def test_full_13_step_synthetic_incident_workflow(isolated_db):
    # 1. Submit synthetic event involving a planted decoy credential.
    ev = create_event(
        EventCreate(
            event_type="credential_access",
            resource_type="decoy_credential",
            resource_id="decoy-api-credential-001",
            credential_id="decoy-api-credential-001",
            actor_label="member2-e2e-session",
        )
    )

    # 2. Verify event is saved.
    saved = read_event(ev["id"])
    assert saved["id"] == ev["id"]
    assert saved["resource_id"] == "decoy-api-credential-001"
    assert saved["previous_hash"] is None

    # 3. Verify correct detection rule is triggered.
    assert saved["rule_id"] == "RULE-DECOY-CRED-001"
    assert saved["base_rule_id"] == "RULE-DECOY-CRED-001"
    assert saved["severity"] == "high"
    assert saved["confidence"] == pytest.approx(0.98)

    # 4. Verify detection metadata is persisted in SQLite.
    with database.get_connection() as connection:
        det = connection.execute(
            "SELECT * FROM event_detections WHERE event_id = ?", (ev["id"],)
        ).fetchone()
    assert det is not None
    assert det["rule_id"] == "RULE-DECOY-CRED-001"
    assert det["window_minutes"] == 60

    # 5. Verify incident is generated.
    incidents = read_incidents()
    assert len(incidents) == 1
    inc_id = incidents[0]["id"]
    assert incidents[0]["event_id"] == ev["id"]
    assert incidents[0]["status"] == "New"
    assert incidents[0]["rule_id"] == "RULE-DECOY-CRED-001"

    # 6. Verify event is included in a credential journey.
    journey = read_journey(saved["journey_id"])
    assert journey["event_count"] == 1
    assert journey["events"][0]["id"] == ev["id"]
    assert journey["actorLabel"] == "member2-e2e-session"
    assert journey["sourceIp"] == "Not recorded"
    assert journey["related_incident_ids"] == [f"INC-{inc_id}"]

    # 7. Verify evidence record is generated with genesis anchor and related incident.
    evidence_list = read_evidence_list()
    assert len(evidence_list) == 1
    evd = evidence_list[0]
    assert evd["id"] == f"EVD-{ev['id']}"
    assert evd["relatedEventId"] == f"EVT-{ev['id']}"
    assert evd["relatedIncidentId"] == f"INC-{inc_id}"
    assert evd["related_incident_id"] == inc_id
    assert evd["previousEventHash"] == "0" * 64
    assert evd["verificationStatus"] == "Verified"

    detail_evd = read_evidence_detail(ev["id"])
    assert detail_evd["evidence_id"] == f"EVD-{ev['id']}"
    assert detail_evd["related_incident_id"] == inc_id
    assert detail_evd["event"]["rule_id"] == "RULE-DECOY-CRED-001"
    assert "not a complete legal chain-of-custody" in detail_evd["limitation_notice"].lower()

    # 8. Verify evidence chain passes integrity verification.
    ver = verify_evidence_by_path(ev["id"])
    assert ver["valid"] is True
    assert ver["verified_through_event_id"] == ev["id"]

    # 9. Add an analyst note.
    note = create_incident_note(
        inc_id,
        IncidentNoteCreate(author="Ananya Rao", note="Confirmed isolated synthetic decoy hit."),
    )
    assert note["incident_id"] == inc_id

    # 10. Update the incident status.
    updated = patch_incident(inc_id, IncidentUpdate(status="Under Investigation"))
    assert updated["status"] == "Under Investigation"

    # 11. Initiate simulated containment.
    action = create_containment_action(
        inc_id,
        ContainmentActionCreate(
            action_type="deactivate_synthetic_decoy",
            target_id="decoy-api-credential-001",
        ),
    )
    assert action["simulated"] is True
    assert read_decoy("decoy-api-credential-001")["status"] == "inactive"

    # Simulate backend restart: re-run idempotent initialize_database().
    database.initialize_database()
    reloaded = read_incident(inc_id)
    assert reloaded["status"] == "Under Investigation"
    assert reloaded["notes"][0]["note"] == "Confirmed isolated synthetic decoy hit."
    assert reloaded["containment_actions"][0]["simulated"] is True

    # 12. Export the incident report.
    report = export_incident(inc_id)

    # 13. Verify report contains event, incident, journey, observed_vs_inferred, and evidence.
    assert report["export_format"] == "trust_labyrinth_incident_json_v1"
    assert report["incident"]["id"] == inc_id
    assert report["incident"]["status"] == "Under Investigation"
    assert len(report["incident"]["notes"]) == 1
    assert len(report["incident"]["containment_actions"]) == 1
    assert report["journey"]["journey_id"] == saved["journey_id"]
    assert report["journey"]["events"][0]["id"] == ev["id"]
    assert len(report["observed_vs_inferred"]["observed_events"]) == 1
    assert report["observed_vs_inferred"]["inferred_connections"] == []
    assert report["evidence_manifest"]["chain_valid"] is True
    assert report["evidence_manifest"]["event_count"] == 1


def test_evidence_detects_missing_event_and_broken_previous_hash(isolated_db):
    ev1 = create_event(
        EventCreate(
            event_type="canary_read",
            resource_type="canary_file",
            resource_id="canary-finance-keys-001",
        )
    )
    ev2 = create_event(
        EventCreate(
            event_type="endpoint_probe",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-users-001",
        )
    )
    ev3 = create_event(
        EventCreate(
            event_type="admin_probe",
            resource_type="decoy_admin",
            resource_id="decoy-admin-portal-001",
        )
    )
    assert verify_evidence_by_path(ev3["id"])["valid"] is True

    # Simulate deletion of middle event ev2 (temporarily drop append-only trigger in temp DB).
    with database.get_connection() as connection:
        connection.execute("DROP TRIGGER prevent_security_event_delete")
        connection.execute("DELETE FROM event_detections WHERE event_id = ?", (ev2["id"],))
        connection.execute("DELETE FROM incidents WHERE event_id = ?", (ev2["id"],))
        connection.execute("DELETE FROM security_events WHERE id = ?", (ev2["id"],))

    gap_check = verify_evidence_by_path(ev3["id"])
    assert gap_check["valid"] is False
    assert gap_check["failed_event_id"] == ev3["id"]
    assert "hash-chain link failed" in gap_check["message"].lower()

    ev_list = read_evidence_list()
    assert ev_list[0]["verificationStatus"] == "Verified"
    assert ev_list[1]["verificationStatus"] == "Failed"
    assert ev_list[1]["failureReason"] is not None

    # Verify manifest reflects broken chain accurately.
    manifest = read_evidence_manifest()
    assert manifest["chain_valid"] is False

    # Non-existent event returns 404.
    with pytest.raises(HTTPException) as missing:
        verify_evidence_by_path(99999)
    assert missing.value.status_code == 404


def test_actor_correlation_window_boundary_and_explicit_journey(isolated_db, monkeypatch):
    tight = config.Settings(
        app_name=config.settings.app_name,
        database_path=config.settings.database_path,
        cors_origins=config.settings.cors_origins,
        repeated_activity_window_minutes=60,
        repeated_activity_threshold=3,
        actor_correlation_window_minutes=15,
    )
    monkeypatch.setattr(journeys_service, "settings", tight)

    # Insert an older event (>15m ago) with same actor on another resource.
    old_ts = (datetime.now(timezone.utc) - timedelta(minutes=45)).isoformat(
        timespec="microseconds"
    )
    with database.get_connection() as connection:
        ev_data = {
            "event_type": "endpoint_probe",
            "resource_type": "decoy_endpoint",
            "resource_id": "decoy-endpoint-users-001",
            "credential_id": None,
            "journey_id": None,
            "actor_label": "boundary-actor",
            "occurred_at": old_ts,
            "severity": "medium",
            "confidence": 0.82,
            "detection_reason": "Legacy synthetic event without event_detections row.",
        }
        digest = calculate_event_hash(ev_data, None)
        connection.execute(
            """
            INSERT INTO security_events (
                event_type, resource_type, resource_id, credential_id,
                journey_id, actor_label, occurred_at, severity, confidence,
                detection_reason, previous_hash, integrity_hash
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                ev_data["event_type"],
                ev_data["resource_type"],
                ev_data["resource_id"],
                None,
                None,
                "boundary-actor",
                old_ts,
                "medium",
                0.82,
                ev_data["detection_reason"],
                None,
                digest,
            ),
        )

    # Legacy event without event_detections row remains readable.
    all_evs = read_events()
    assert len(all_evs) == 1
    assert all_evs[0]["rule_id"] is None

    # Explicit journey_id correlation works and ignores out-of-window actor event.
    ev_new = create_event(
        EventCreate(
            event_type="credential_access",
            resource_type="decoy_credential",
            resource_id="decoy-api-credential-001",
            credential_id="decoy-api-credential-001",
            journey_id="explicit-journey-001",
            actor_label="boundary-actor",
        )
    )
    assert ev_new["journey_id"] == "explicit-journey-001"
    j = read_journey("explicit-journey-001")
    assert j["inferred_actor_correlations"] == []

    # Empty / nonexistent journey returns 404.
    with pytest.raises(HTTPException) as missing:
        read_journey("nonexistent-journey-id")
    assert missing.value.status_code == 404

    # Inactive non-credential decoy rejects event creation with 422.
    patch_decoy_status("canary-finance-keys-001", DecoyResourceStatusUpdate(active=False))
    with pytest.raises(HTTPException) as inactive_exc:
        create_event(
            EventCreate(
                event_type="canary_read",
                resource_type="canary_file",
                resource_id="canary-finance-keys-001",
            )
        )
    assert inactive_exc.value.status_code == 422
