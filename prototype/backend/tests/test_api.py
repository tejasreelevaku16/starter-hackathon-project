"""Focused API tests for health checks and synthetic event recording."""

import pytest
from fastapi import HTTPException

from app import database
from app.routes.events import create_event
from app.routes.health import health_check
from app.routes.incidents import read_incidents
from app.schemas import EventCreate
from app.services.evidence import verify_chain_through

DECOY_ID = "decoy-api-credential-001"


@pytest.fixture
def initialized_database(tmp_path, monkeypatch):
    database_path = tmp_path / "test-trust-labyrinth.db"
    monkeypatch.setattr(database, "get_database_path", lambda: database_path)
    database.initialize_database()
    return database_path


def test_health_reports_database_connection(initialized_database):
    assert health_check() == {"status": "healthy", "database": "connected"}


def test_event_creation_detects_only_registered_synthetic_decoy(
    initialized_database,
):
    event = create_event(
        EventCreate(
            event_type="credential_reference_observed",
            resource_type="decoy_credential",
            resource_id=DECOY_ID,
            credential_id=DECOY_ID,
            actor_label="synthetic-demo-actor",
        )
    )

    assert event["severity"] == "high"
    assert event["confidence"] == pytest.approx(0.98)
    assert event["detection_reason"].startswith(
        "Interaction with a planted synthetic decoy credential"
    )
    assert event["journey_id"]
    assert event["previous_hash"] is None
    assert len(event["integrity_hash"]) == 64

    incidents = read_incidents()
    assert len(incidents) == 1
    assert "not credential theft" in incidents[0]["summary"]

    with database.get_connection() as connection:
        verification = verify_chain_through(connection, event["id"])
    assert verification["valid"] is True
    assert verification["verified_through_event_id"] == event["id"]


def test_event_creation_rejects_unknown_decoy(initialized_database):
    with pytest.raises(HTTPException) as error:
        create_event(
            EventCreate(
                event_type="credential_reference_observed",
                resource_type="decoy_credential",
                resource_id="unregistered-credential",
                credential_id="unregistered-credential",
            )
        )
    assert error.value.status_code == 422

def test_event_schema_rejects_secret_fields():
    with pytest.raises(ValueError):
        EventCreate.model_validate(
            {
                "event_type": "credential_reference_observed",
                "resource_type": "decoy_credential",
                "resource_id": DECOY_ID,
                "credential_id": DECOY_ID,
                "password": "must-not-be-accepted",
            }
        )
