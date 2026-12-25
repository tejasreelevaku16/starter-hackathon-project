"""Comprehensive tests for detection, correlation, journeys, incidents, and evidence.

All tests run against isolated temporary SQLite databases so trust_labyrinth.db
is never modified.
"""

from datetime import datetime, timedelta, timezone
import sqlite3

import pytest
from fastapi import HTTPException

from app import config, database
from app.detection import detect_interaction, evaluate_detection_rules
from app.models import DecoyCredential
from app.routes.decoys import patch_decoy_status, read_decoy, read_decoy_categories, read_decoys
from app.routes.environment import read_environment
from app.routes.events import create_event, read_events
from app.routes.evidence import (
    read_evidence_detail,
    read_evidence_manifest,
    verify_evidence_by_path,
)
from app.routes.health import health_check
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
from app.services import events as events_service
from app.services import journeys as journeys_service
from app.services.evidence import calculate_event_hash


@pytest.fixture
def isolated_db(tmp_path, monkeypatch):
    database_path = tmp_path / "test-completion.db"
    monkeypatch.setattr(database, "get_database_path", lambda: database_path)
    database.initialize_database()
    return database_path


def _insert_backdated_event(
    *,
    event_type: str,
    resource_type: str,
    resource_id: str,
    credential_id: str | None = None,
    journey_id: str | None = None,
    actor_label: str | None = None,
    minutes_ago: int = 120,
):
    """Insert a valid chained event backdated in UTC inside the temp test DB only."""
    occurred_at = (
        datetime.now(timezone.utc) - timedelta(minutes=minutes_ago)
    ).isoformat(timespec="microseconds")
    with database.get_connection() as connection:
        prev = connection.execute(
            "SELECT integrity_hash FROM security_events ORDER BY id DESC LIMIT 1"
        ).fetchone()
        previous_hash = prev["integrity_hash"] if prev else None
        event_data = {
            "event_type": event_type,
            "resource_type": resource_type,
            "resource_id": resource_id,
            "credential_id": credential_id,
            "journey_id": journey_id,
            "actor_label": actor_label,
            "occurred_at": occurred_at,
            "severity": "medium",
            "confidence": 0.85,
            "detection_reason": "Backdated synthetic test event.",
        }
        digest = calculate_event_hash(event_data, previous_hash)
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
                actor_label,
                occurred_at,
                "medium",
                0.85,
                event_data["detection_reason"],
                previous_hash,
                digest,
            ),
        )
        return cursor.lastrowid


def test_every_detection_rule_and_persistence(isolated_db):
    # Fallback when no credential and unrecognized resource type
    fallback = detect_interaction(None)
    assert fallback.severity == "low"
    assert fallback.confidence == pytest.approx(0.60)
    assert fallback.rule_id is None
    assert fallback.incident_title is None

    # 1. RULE-DECOY-CRED-001
    ev_cred = create_event(
        EventCreate(
            event_type="credential_access",
            resource_type="decoy_credential",
            resource_id="decoy-api-credential-001",
            credential_id="decoy-api-credential-001",
            actor_label="actor-rule-cred",
        )
    )
    assert ev_cred["rule_id"] == "RULE-DECOY-CRED-001"
    assert ev_cred["base_rule_id"] == "RULE-DECOY-CRED-001"
    assert ev_cred["severity"] == "high"
    assert ev_cred["confidence"] == pytest.approx(0.98)

    # 2. RULE-DECOY-DB-001
    ev_db = create_event(
        EventCreate(
            event_type="db_credential_access",
            resource_type="decoy_db_credential",
            resource_id="decoy-db-credential-001",
            credential_id="decoy-db-credential-001",
            actor_label="actor-rule-db",
        )
    )
    assert ev_db["rule_id"] == "RULE-DECOY-DB-001"
    assert ev_db["severity"] == "high"
    assert ev_db["confidence"] == pytest.approx(0.94)

    # 3. RULE-CANARY-FILE-001
    ev_canary = create_event(
        EventCreate(
            event_type="canary_read",
            resource_type="canary_file",
            resource_id="canary-finance-keys-001",
            actor_label="actor-rule-canary",
        )
    )
    assert ev_canary["rule_id"] == "RULE-CANARY-FILE-001"
    assert ev_canary["severity"] == "medium"
    assert "does not prove" in ev_canary["detection_reason"].lower()

    # 4. RULE-DECOY-CONFIG-001
    ev_cfg = create_event(
        EventCreate(
            event_type="config_read",
            resource_type="decoy_config",
            resource_id="decoy-config-env-001",
            actor_label="actor-rule-cfg",
        )
    )
    assert ev_cfg["rule_id"] == "RULE-DECOY-CONFIG-001"
    assert ev_cfg["severity"] == "medium"
    assert "does not prove" in ev_cfg["detection_reason"].lower()

    # 5. RULE-DECOY-ADMIN-001
    ev_admin = create_event(
        EventCreate(
            event_type="admin_page_probe",
            resource_type="decoy_admin",
            resource_id="decoy-admin-portal-001",
            actor_label="actor-rule-admin",
        )
    )
    assert ev_admin["rule_id"] == "RULE-DECOY-ADMIN-001"
    assert ev_admin["severity"] == "high"
    assert ev_admin["confidence"] == pytest.approx(0.90)

    # 6. RULE-DECOY-ENDPOINT-001
    ev_ep = create_event(
        EventCreate(
            event_type="endpoint_probe",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-users-001",
            actor_label="actor-rule-ep",
        )
    )
    assert ev_ep["rule_id"] == "RULE-DECOY-ENDPOINT-001"
    assert ev_ep["severity"] == "medium"
    assert ev_ep["confidence"] == pytest.approx(0.82)

    # 7. RULE-DECOY-CRED-REPLAY-002 (DB credential presented at trap endpoint)
    ev_replay = create_event(
        EventCreate(
            event_type="db_credential_replay",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-billing-001",
            credential_id="decoy-db-credential-001",
            actor_label="actor-rule-replay",
        )
    )
    assert ev_replay["rule_id"] == "RULE-DECOY-CRED-REPLAY-002"
    assert ev_replay["severity"] == "critical"
    assert "fake database credential" in ev_replay["detection_reason"].lower()

    # Verify event_detections table persistence and rule_id query filter
    with database.get_connection() as connection:
        count = connection.execute(
            "SELECT COUNT(*) FROM event_detections"
        ).fetchone()[0]
    assert count == 7

    filtered = read_events(rule_id="RULE-DECOY-CONFIG-001")
    assert [e["id"] for e in filtered] == [ev_cfg["id"]]

    # Incident severity/confidence match detection result
    incidents = read_incidents()
    inc_by_event = {i["event_id"]: i for i in incidents}
    for ev in (ev_cred, ev_db, ev_canary, ev_cfg, ev_admin, ev_ep, ev_replay):
        inc = inc_by_event[ev["id"]]
        assert inc["severity"] == ev["severity"]
        assert inc["confidence"] == pytest.approx(ev["confidence"])
        assert inc["rule_id"] == ev["rule_id"]


def test_resource_type_mismatch_rejected(isolated_db):
    with pytest.raises(HTTPException) as exc:
        create_event(
            EventCreate(
                event_type="probe",
                resource_type="canary_file",
                resource_id="decoy-endpoint-billing-001",
            )
        )
    assert exc.value.status_code == 422
    assert "does not match registered type" in exc.value.detail

    with pytest.raises(HTTPException) as exc_db:
        create_event(
            EventCreate(
                event_type="probe",
                resource_type="decoy_credential",
                resource_id="decoy-db-credential-001",
                credential_id="decoy-db-credential-001",
            )
        )
    assert exc_db.value.status_code == 422


def test_repeated_activity_time_window_and_separate_dimensions(isolated_db, monkeypatch):
    # Events older than the 30-minute window must NOT trigger escalation.
    tight_settings = config.Settings(
        app_name=config.settings.app_name,
        database_path=config.settings.database_path,
        cors_origins=config.settings.cors_origins,
        repeated_activity_window_minutes=30,
        repeated_activity_threshold=3,
        actor_correlation_window_minutes=30,
    )
    monkeypatch.setattr(events_service, "settings", tight_settings)
    monkeypatch.setattr(journeys_service, "settings", tight_settings)

    _insert_backdated_event(
        event_type="endpoint_probe",
        resource_type="decoy_endpoint",
        resource_id="decoy-endpoint-users-001",
        actor_label="old-actor",
        minutes_ago=90,
    )
    _insert_backdated_event(
        event_type="endpoint_probe",
        resource_type="decoy_endpoint",
        resource_id="decoy-endpoint-users-001",
        actor_label="old-actor",
        minutes_ago=60,
    )

    fresh_single = create_event(
        EventCreate(
            event_type="endpoint_probe",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-users-001",
            actor_label="new-actor",
        )
    )
    assert fresh_single["repeated_activity"] is False
    assert fresh_single["severity"] == "medium"
    assert fresh_single["rule_id"] == "RULE-DECOY-ENDPOINT-001"

    # Unrelated actor hitting same resource twice must NOT mix with unrelated credential count.
    result_separate = evaluate_detection_rules(
        resource_type="canary_file",
        resource_id="canary-finance-keys-001",
        credential=None,
        resource_count=1,
        credential_count=1,
        actor_count=1,
        repeat_threshold=3,
        window_minutes=30,
    )
    assert result_separate.repeated_activity is False
    assert result_separate.rule_id == "RULE-CANARY-FILE-001"

    # 2nd and 3rd events within window on the same resource escalate & record dimension.
    create_event(
        EventCreate(
            event_type="endpoint_probe",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-users-001",
            actor_label="actor-2",
        )
    )
    third = create_event(
        EventCreate(
            event_type="endpoint_probe",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-users-001",
            actor_label="actor-3",
        )
    )
    assert third["repeated_activity"] is True
    assert third["severity"] == "high"
    assert third["rule_id"] == "RULE-DECOY-ENDPOINT-001+RULE-REPEATED-ACTIVITY-001"
    assert third["repeat_dimension"] == "resource"
    assert third["repeat_count"] == 3
    assert third["detection_window_minutes"] == 30
    assert "does not confirm same attacker" in third["detection_reason"].lower()

    # Evidence chain remains valid even with backdated events.
    assert verify_evidence_by_path(third["id"])["valid"] is True


def test_reverse_binding_multiple_bindings_and_non_merging_actors(isolated_db):
    # Reverse binding order: decoy_db_credential FIRST, then bound decoy_config SECOND.
    ev_db = create_event(
        EventCreate(
            event_type="db_credential_used",
            resource_type="decoy_db_credential",
            resource_id="decoy-db-credential-001",
            credential_id="decoy-db-credential-001",
            actor_label="shared-session-x",
        )
    )
    ev_cfg = create_event(
        EventCreate(
            event_type="config_read",
            resource_type="decoy_config",
            resource_id="decoy-config-env-001",
            actor_label="shared-session-x",
        )
    )
    assert ev_cfg["journey_id"] == ev_db["journey_id"]

    # Add a second binding on canary-dev-config-001 -> decoy-admin-credential-001
    # to confirm resolve_journey_assignment inspects ALL bindings, not just bindings[0].
    with database.get_connection() as connection:
        connection.execute(
            """
            INSERT INTO decoy_resource_bindings
                (resource_id, credential_id, binding_type, description)
            VALUES (?, ?, ?, ?)
            """,
            (
                "canary-dev-config-001",
                "decoy-admin-credential-001",
                "contains_decoy_identifier",
                "Synthetic secondary binding for multi-binding test.",
            ),
        )

    ev_admin_cred = create_event(
        EventCreate(
            event_type="credential_access",
            resource_type="decoy_credential",
            resource_id="decoy-admin-credential-001",
            credential_id="decoy-admin-credential-001",
            actor_label="shared-session-x",
        )
    )
    # Different decoy credential must NOT be merged just because actor_label matches!
    assert ev_admin_cred["journey_id"] != ev_db["journey_id"]

    # Now read canary-dev-config-001 (bound to BOTH api and admin credentials).
    # Only admin credential has an active journey, so the second binding must match!
    ev_canary = create_event(
        EventCreate(
            event_type="canary_read",
            resource_type="canary_file",
            resource_id="canary-dev-config-001",
            actor_label="other-session",
        )
    )
    assert ev_canary["journey_id"] == ev_admin_cred["journey_id"]

    # Inspect db journey: verify related_incident_ids, actorLabel, honest sourceIp,
    # observed vs inferred separation, and bounded-window inferred_actor_correlations.
    db_journey = read_journey(ev_db["journey_id"])
    assert db_journey["event_count"] == 2
    assert len(db_journey["related_incident_ids"]) == 2
    assert db_journey["actorLabel"] == "shared-session-x"
    assert db_journey["sourceIp"] == "Not recorded"
    assert len(db_journey["observed_events"]) == 2
    assert len(db_journey["inferred_connections"]) == 1
    assert db_journey["inferred_connections"][0]["association_source"] == (
        "resource_credential_binding"
    )
    assert len(db_journey["inferred_actor_correlations"]) == 1
    corr = db_journey["inferred_actor_correlations"][0]
    assert corr["event_id"] == ev_admin_cred["id"]
    assert corr["merged_into_journey"] is False
    assert corr["kind"] == "inferred"
    assert "does not confirm same attacker" in corr["reason"].lower()

    # Turning off actor correlations returns empty list.
    without_corr = read_journey(
        ev_db["journey_id"], include_actor_correlations=False
    )
    assert without_corr["inferred_actor_correlations"] == []

    # Incidents linked to the same journey expose all related_incident_ids.
    incidents = read_incidents()
    db_inc_id = int(db_journey["related_incident_ids"][0].replace("INC-", ""))
    detail = read_incident(db_inc_id)
    assert len(detail["related_incident_ids"]) == 2
    assert len(detail["related_event_ids"]) == 2
    assert detail["evidence_verification"]["valid"] is True
    assert len(incidents) == 4


def test_duplicate_incident_blocked_and_end_to_end_flows(isolated_db):
    assert health_check() == {"status": "healthy", "database": "connected"}
    env = read_environment()
    assert env["company"]["name"] == "Nexus Finance Technologies"
    assert len(read_decoys()) == 9
    assert len(read_decoy_categories()) == 6

    ev = create_event(
        EventCreate(
            event_type="credential_access",
            resource_type="decoy_credential",
            resource_id="decoy-api-credential-001",
            credential_id="decoy-api-credential-001",
            actor_label="e2e-actor",
        )
    )
    inc = read_incidents()[0]

    # DB UNIQUE(event_id) constraint prevents duplicate incidents for the same event.
    with database.get_connection() as connection:
        with pytest.raises(sqlite3.IntegrityError):
            connection.execute(
                """
                INSERT INTO incidents (event_id, title, summary, severity, confidence, status, created_at)
                VALUES (?, 'Dup', 'Dup', 'high', 0.9, 'New', ?)
                """,
                (ev["id"], ev["occurred_at"]),
            )

    patch_incident(inc["id"], IncidentUpdate(status="Escalated"))
    create_incident_note(
        inc["id"], IncidentNoteCreate(author="Ananya Rao", note="Escalated in demo.")
    )
    action = create_containment_action(
        inc["id"],
        ContainmentActionCreate(
            action_type="deactivate_synthetic_decoy",
            target_id="decoy-api-credential-001",
        ),
    )
    assert action["simulated"] is True
    assert read_decoy("decoy-api-credential-001")["status"] == "inactive"

    bundle = export_incident(inc["id"])
    assert bundle["evidence_manifest"]["chain_valid"] is True
    assert "not a complete legal chain-of-custody" in read_evidence_detail(ev["id"])[
        "limitation_notice"
    ].lower()
    assert read_evidence_manifest(incident_id=inc["id"])["chain_valid"] is True

    # Reactivate decoy for clean test teardown behavior
    patch_decoy_status("decoy-api-credential-001", DecoyResourceStatusUpdate(active=True))
    assert read_decoy("decoy-api-credential-001")["status"] == "active"

    # Append-only trigger check
    with database.get_connection() as connection:
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            connection.execute(
                "DELETE FROM security_events WHERE id = ?", (ev["id"],)
            )
