"""Comprehensive regression and feature tests for the Trust Labyrinth backend.

All tests run against an isolated temporary SQLite database so the developer's
local demonstration database is never modified.
"""

import sqlite3

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from app import database
from app.main import app, root
from app.routes.credentials import read_credentials
from app.routes.dashboard import read_dashboard_stats
from app.routes.decoys import (
    create_decoy,
    patch_decoy_status,
    read_decoy,
    read_decoy_categories,
    read_decoys,
)
from app.routes.environment import read_environment
from app.routes.events import create_event, read_event, read_events
from app.routes.evidence import (
    read_evidence_detail,
    read_evidence_list,
    read_evidence_manifest,
    verify_evidence,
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
from app.routes.journeys import (
    read_credential_journeys,
    read_journey,
    read_journeys,
)
from app.routes.resources import read_resource, read_resources
from app.schemas import (
    ContainmentActionCreate,
    DecoyResourceCreate,
    DecoyResourceStatusUpdate,
    EventCreate,
    IncidentNoteCreate,
    IncidentUpdate,
)


@pytest.fixture
def isolated_db(tmp_path, monkeypatch):
    database_path = tmp_path / "test-platform.db"
    monkeypatch.setattr(database, "get_database_path", lambda: database_path)
    database.initialize_database()
    # Calling initialize_database twice confirms idempotency.
    database.initialize_database()
    return database_path


def test_root_and_health(isolated_db):
    root_payload = root()
    assert root_payload["status"] == "ready"
    assert "synthetic" in root_payload["notice"].lower()
    assert health_check() == {"status": "healthy", "database": "connected"}


def test_environment_and_resources(isolated_db):
    env = read_environment()
    assert env["company"]["name"] == "Nexus Finance Technologies"
    assert env["employee_count"] == 4
    assert len(env["employees"]) == 4
    assert env["resource_count"] == 8
    assert len(env["resources"]) == 8

    all_resources = read_resources()
    assert len(all_resources) == 8
    assert all(r["classification"] == "synthetic" for r in all_resources)
    assert all(r["active"] is True for r in all_resources)

    finance_resources = read_resources(department="Finance")
    assert len(finance_resources) >= 1
    assert all(r["department"] == "Finance" for r in finance_resources)

    one = read_resource("RES-FIN-DB-001")
    assert one["name"] == "Finance Database"

    with pytest.raises(HTTPException) as exc:
        read_resource("RES-DOES-NOT-EXIST")
    assert exc.value.status_code == 404


def test_decoy_registry_register_and_toggle(isolated_db):
    initial = read_decoys()
    ids = {d["id"] for d in initial}
    assert "decoy-api-credential-001" in ids
    assert "decoy-admin-credential-001" in ids
    assert "canary-dev-config-001" in ids
    assert "decoy-endpoint-billing-001" in ids
    assert "decoy-admin-portal-001" in ids
    assert "decoy-db-credential-001" in ids
    assert "decoy-config-env-001" in ids

    created = create_decoy(
        DecoyResourceCreate(
            id="decoy-api-credential-999",
            name="Synthetic Treasury API Decoy",
            resource_type="decoy_credential",
            description="Synthetic decoy identifier only; contains no secret.",
            location="/srv/synthetic-app/treasury.env.decoy",
        )
    )
    assert created["active"] is True
    assert created["classification"] == "synthetic"

    # Synced with legacy /api/credentials endpoint.
    legacy_ids = {c["id"] for c in read_credentials()}
    assert "decoy-api-credential-999" in legacy_ids

    # Duplicate ID rejected with HTTP 409.
    with pytest.raises(HTTPException) as dup:
        create_decoy(
            DecoyResourceCreate(
                id="decoy-api-credential-999",
                name="Duplicate",
                resource_type="decoy_credential",
                description="Duplicate test.",
                location="/srv/synthetic-app/dup",
            )
        )
    assert dup.value.status_code == 409

    # Deactivate and verify rejection on event submission.
    deactivated = patch_decoy_status(
        "decoy-api-credential-999", DecoyResourceStatusUpdate(active=False)
    )
    assert deactivated["active"] is False

    with pytest.raises(HTTPException) as inactive_exc:
        create_event(
            EventCreate(
                event_type="credential_reference_observed",
                resource_type="decoy_credential",
                resource_id="decoy-api-credential-999",
                credential_id="decoy-api-credential-999",
            )
        )
    assert inactive_exc.value.status_code == 422

    # Reactivate succeeds and allows events again.
    reactivated = patch_decoy_status(
        "decoy-api-credential-999", DecoyResourceStatusUpdate(active=True)
    )
    assert reactivated["active"] is True

    fetched = read_decoy("decoy-api-credential-999")
    assert fetched["active"] is True

    with pytest.raises(HTTPException) as missing:
        read_decoy("decoy-missing-xyz")
    assert missing.value.status_code == 404


def test_stage1_deception_registry_categories_and_filtering(isolated_db):
    all_decoys = read_decoys()
    assert len(all_decoys) == 9

    required_categories = {
        "Decoy API Keys",
        "Canary Files",
        "Fake Admin Interfaces",
        "Fake Database Credentials",
        "Decoy Internal APIs",
    }
    present_categories = {item["category"] for item in all_decoys}
    assert required_categories.issubset(present_categories)

    # Every resource carries required synthetic metadata and backward-compatible fields.
    for item in all_decoys:
        assert item["id"]
        assert item["name"]
        assert item["category"]
        assert item["description"]
        assert item["location"]
        assert item["planted_at"]
        assert item["classification"] == "synthetic"
        assert item["active"] is True
        assert item["status"] == "active"

    # Existing three decoy credentials remain intact on legacy /api/credentials.
    credentials = read_credentials()
    cred_ids = {c["id"] for c in credentials}
    assert cred_ids == {
        "decoy-api-credential-001",
        "decoy-admin-credential-001",
        "decoy-db-credential-001",
    }

    # decoy-db-credential-001 is explicitly categorized as Fake Database Credentials.
    db_cred = read_decoy("decoy-db-credential-001")
    assert db_cred["category"] == "Fake Database Credentials"
    assert db_cred["resource_type"] == "decoy_db_credential"
    assert db_cred["status"] == "active"

    # Inspect one resource from each of the five required categories.
    sample_ids = {
        "Decoy API Keys": "decoy-api-credential-001",
        "Canary Files": "canary-dev-config-001",
        "Fake Admin Interfaces": "decoy-admin-portal-001",
        "Fake Database Credentials": "decoy-db-credential-001",
        "Decoy Internal APIs": "decoy-endpoint-billing-001",
    }
    for expected_category, decoy_id in sample_ids.items():
        detail = read_decoy(decoy_id)
        assert detail["id"] == decoy_id
        assert detail["category"] == expected_category

    # Category filtering: exact, case-insensitive, combined with active, and unknown.
    db_filtered = read_decoys(category="Fake Database Credentials")
    assert [d["id"] for d in db_filtered] == ["decoy-db-credential-001"]

    canary_ci = read_decoys(category="canary files")
    assert len(canary_ci) == 2
    assert {d["id"] for d in canary_ci} == {
        "canary-dev-config-001",
        "canary-finance-keys-001",
    }

    assert read_decoys(category="Nonexistent Category") == []

    # Parameterized SQL safety: injection-like string simply matches nothing.
    assert read_decoys(category="' OR '1'='1") == []

    # Category summary endpoint counts and status synchronization.
    summaries = read_decoy_categories()
    by_cat = {row["category"]: row for row in summaries}
    assert required_categories.issubset(by_cat.keys())
    assert by_cat["Decoy API Keys"]["total_count"] == 2
    assert by_cat["Canary Files"]["total_count"] == 2
    assert by_cat["Fake Admin Interfaces"]["total_count"] == 1
    assert by_cat["Fake Database Credentials"]["total_count"] == 1
    assert by_cat["Decoy Internal APIs"]["total_count"] == 2
    assert sum(row["total_count"] for row in summaries) == 9

    toggled = patch_decoy_status(
        "decoy-db-credential-001", DecoyResourceStatusUpdate(active=False)
    )
    assert toggled["active"] is False
    assert toggled["status"] == "inactive"
    assert (
        read_decoys(category="Fake Database Credentials", active=True) == []
    )
    inactive_db = read_decoys(category="Fake Database Credentials", active=False)
    assert [d["id"] for d in inactive_db] == ["decoy-db-credential-001"]

    updated_by_cat = {row["category"]: row for row in read_decoy_categories()}
    assert updated_by_cat["Fake Database Credentials"]["active_count"] == 0
    assert updated_by_cat["Fake Database Credentials"]["inactive_count"] == 1

    with pytest.raises(HTTPException) as missing:
        read_decoy("does-not-exist-stage1")
    assert missing.value.status_code == 404


def test_event_validation_rejects_secrets_and_extra_fields():
    with pytest.raises(ValidationError):
        EventCreate.model_validate(
            {
                "event_type": "decoy_access",
                "resource_type": "canary_file",
                "resource_id": "canary-dev-config-001",
                "api_key": "must-reject",
            }
        )
    with pytest.raises(ValidationError):
        EventCreate(
            event_type="decoy_access",
            resource_type="canary_file",
            resource_id="canary-dev-config-001",
            actor_label="Authorization: Bearer demo-value",
        )
    with pytest.raises(ValidationError):
        DecoyResourceCreate.model_validate(
            {
                "id": "decoy-bad-001",
                "name": "Bad",
                "resource_type": "decoy_credential",
                "description": "Test",
                "location": "/tmp/x",
                "secret": "forbidden",
            }
        )


def test_detection_rules_and_repeated_activity(isolated_db):
    canary_event = create_event(
        EventCreate(
            event_type="canary_file_read",
            resource_type="canary_file",
            resource_id="canary-finance-keys-001",
            actor_label="session-alpha",
        )
    )
    assert canary_event["severity"] == "medium"
    assert "does not prove" in canary_event["detection_reason"].lower()
    assert canary_event["occurred_at"].endswith("+00:00")

    admin_event = create_event(
        EventCreate(
            event_type="decoy_admin_access",
            resource_type="decoy_admin",
            resource_id="decoy-admin-portal-001",
            actor_label="session-beta",
        )
    )
    assert admin_event["severity"] == "high"

    # Third related interaction on same actor/resource triggers repeated-activity escalation.
    create_event(
        EventCreate(
            event_type="decoy_endpoint_probe",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-users-001",
            actor_label="session-repeat",
        )
    )
    create_event(
        EventCreate(
            event_type="decoy_endpoint_probe",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-users-001",
            actor_label="session-repeat",
        )
    )
    third = create_event(
        EventCreate(
            event_type="decoy_endpoint_probe",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-users-001",
            actor_label="session-repeat",
        )
    )
    assert third["severity"] == "high"
    assert "repeated suspicious interaction" in third["detection_reason"].lower()
    assert "does not confirm same attacker" in third["detection_reason"].lower()

    # Direct query helper with default parameters works.
    all_events = read_events()
    assert len(all_events) == 5
    fetched = read_event(canary_event["id"])
    assert fetched["id"] == canary_event["id"]

    with pytest.raises(HTTPException) as exc:
        read_event(99999)
    assert exc.value.status_code == 404


def test_credential_journey_reconstruction_and_inferred_links(isolated_db):
    # Step 1: Access canary developer config file bound to decoy-api-credential-001.
    ev1 = create_event(
        EventCreate(
            event_type="canary_config_read",
            resource_type="canary_file",
            resource_id="canary-dev-config-001",
            actor_label="demo-session-42",
        )
    )
    assert ev1["journey_id"] is not None

    # Step 2: Decoy credential used against decoy billing endpoint -> inferred link to same journey!
    ev2 = create_event(
        EventCreate(
            event_type="decoy_credential_used",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-billing-001",
            credential_id="decoy-api-credential-001",
            actor_label="demo-session-42",
        )
    )
    assert ev2["journey_id"] == ev1["journey_id"]
    assert ev2["severity"] == "critical"

    # Step 3: Subsequent use of same credential stays on the same stable journey ID.
    ev3 = create_event(
        EventCreate(
            event_type="credential_reference_observed",
            resource_type="decoy_credential",
            resource_id="decoy-api-credential-001",
            credential_id="decoy-api-credential-001",
        )
    )
    assert ev3["journey_id"] == ev1["journey_id"]

    journey = read_journey(ev1["journey_id"])
    assert journey["event_count"] == 3
    assert [e["id"] for e in journey["events"]] == [ev1["id"], ev2["id"], ev3["id"]]
    assert len(journey["observed_events"]) == 3
    assert len(journey["inferred_connections"]) == 1
    assert journey["inferred_connections"][0]["association_source"] == (
        "resource_credential_binding"
    )
    assert "does not identify an attacker" in journey["analyst_notice"].lower() or (
        "same attacker" in journey["analyst_notice"].lower()
    )

    assert len(read_journeys()) == 1
    assert len(read_credential_journeys()) == 1


def test_incident_lifecycle_notes_containment_and_export(isolated_db):
    ev = create_event(
        EventCreate(
            event_type="credential_reference_observed",
            resource_type="decoy_credential",
            resource_id="decoy-api-credential-001",
            credential_id="decoy-api-credential-001",
            actor_label="demo-workstation-01",
        )
    )
    incidents = read_incidents()
    assert len(incidents) == 1
    inc_id = incidents[0]["id"]
    assert incidents[0]["status"] == "New"

    updated = patch_incident(
        inc_id,
        IncidentUpdate(
            status="Under Investigation",
            analyst_note="Triaging synthetic decoy interaction.",
            author="Ananya Rao",
        ),
    )
    assert updated["status"] == "Under Investigation"
    assert len(updated["notes"]) == 1
    assert updated["notes"][0]["author"] == "Ananya Rao"

    note = create_incident_note(
        inc_id,
        IncidentNoteCreate(
            author="Dev Mehta",
            note="Verified no real credentials were present.",
        ),
    )
    assert note["incident_id"] == inc_id

    # Simulated containment action deactivates the synthetic decoy only.
    action = create_containment_action(
        inc_id,
        ContainmentActionCreate(
            action_type="deactivate_synthetic_decoy",
            target_id="decoy-api-credential-001",
        ),
    )
    assert action["simulated"] is True
    assert read_decoy("decoy-api-credential-001")["active"] is False

    detail = read_incident(inc_id)
    assert len(detail["timeline"]) == 1
    assert detail["timeline"][0]["id"] == ev["id"]
    assert detail["evidence_verification"]["valid"] is True
    assert len(detail["notes"]) == 2
    assert len(detail["containment_actions"]) == 1

    bundle = export_incident(inc_id)
    assert bundle["export_format"] == "trust_labyrinth_incident_json_v1"
    assert bundle["evidence_manifest"]["chain_valid"] is True

    # Invalid status rejected by Pydantic.
    with pytest.raises(ValidationError):
        IncidentUpdate(status="NotAValidStatus")


def test_evidence_verification_tamper_detection_and_append_only(isolated_db):
    ev1 = create_event(
        EventCreate(
            event_type="canary_file_read",
            resource_type="canary_file",
            resource_id="canary-finance-keys-001",
        )
    )
    ev2 = create_event(
        EventCreate(
            event_type="decoy_endpoint_probe",
            resource_type="decoy_endpoint",
            resource_id="decoy-endpoint-billing-001",
        )
    )
    assert ev2["previous_hash"] == ev1["integrity_hash"]

    assert verify_evidence(ev2["id"])["valid"] is True
    assert verify_evidence_by_path(ev2["id"])["valid"] is True

    detail = read_evidence_detail(ev2["id"])
    assert detail["verification"]["valid"] is True
    assert "legal chain-of-custody" in detail["limitation_notice"].lower()

    manifest = read_evidence_manifest()
    assert manifest["event_count"] == 2
    assert manifest["chain_valid"] is True
    assert len(manifest["manifest_sha256"]) == 64

    evidence_list = read_evidence_list()
    assert len(evidence_list) == 2
    assert all(item["verificationStatus"] == "Verified" for item in evidence_list)

    # Confirm append-only SQLite triggers block UPDATE and DELETE.
    with database.get_connection() as connection:
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            connection.execute(
                "UPDATE security_events SET severity = 'low' WHERE id = ?",
                (ev1["id"],),
            )
        with pytest.raises(sqlite3.IntegrityError, match="append-only"):
            connection.execute(
                "DELETE FROM security_events WHERE id = ?",
                (ev1["id"],),
            )

    # Simulate an out-of-band tampered database by temporarily dropping trigger in test DB.
    with database.get_connection() as connection:
        connection.execute("DROP TRIGGER prevent_security_event_update")
        connection.execute(
            "UPDATE security_events SET resource_id = 'tampered-resource' WHERE id = ?",
            (ev1["id"],),
        )

    tampered = verify_evidence_by_path(ev2["id"])
    assert tampered["valid"] is False
    assert tampered["failed_event_id"] == ev1["id"]
    assert f"event {ev1['id']}" in tampered["message"].lower()


def test_dashboard_stats_and_registered_routes(isolated_db):
    empty_stats = read_dashboard_stats()
    assert empty_stats["totalEvents"] == 0
    assert empty_stats["evidenceIntegrityStatus"] == "No Events Yet"
    assert empty_stats["totalResources"] == 8

    create_event(
        EventCreate(
            event_type="credential_reference_observed",
            resource_type="decoy_credential",
            resource_id="decoy-api-credential-001",
            credential_id="decoy-api-credential-001",
        )
    )
    stats = read_dashboard_stats()
    assert stats["totalEvents"] == 1
    assert stats["activeIncidents"] == 1
    assert stats["triggeredDecoyCredentials"] == 1
    assert stats["evidenceIntegrityStatus"] == "Verified (1 / 1)"
    assert len(stats["activityBreakdown"]) == 1

    # Confirm all expected routes exist in the generated OpenAPI schema.
    route_paths = set(app.openapi()["paths"].keys())
    expected = {
        "/",
        "/api/health",
        "/api/dashboard/stats",
        "/api/environment",
        "/api/resources",
        "/api/resources/{resource_id}",
        "/api/credentials",
        "/api/decoys",
        "/api/decoys/categories",
        "/api/decoys/{decoy_id}",
        "/api/decoys/{decoy_id}/status",
        "/api/events",
        "/api/events/{event_id}",
        "/api/incidents",
        "/api/incidents/{incident_id}",
        "/api/incidents/{incident_id}/notes",
        "/api/incidents/{incident_id}/containment",
        "/api/incidents/{incident_id}/export",
        "/api/journeys",
        "/api/journeys/{journey_id}",
        "/api/credential-journeys",
        "/api/evidence",
        "/api/evidence/manifest",
        "/api/evidence/verify/{event_id}",
        "/api/evidence/{evidence_id}/verify",
        "/api/evidence/{event_id}",
    }
    missing = expected - route_paths
    assert not missing, f"Missing expected routes: {sorted(missing)}"
