"""Verify event evidence hashes, list records, and export manifests."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from app.database import get_connection
from app.schemas import EvidenceDetailRead, EvidenceVerification
from app.services.evidence import (
    LIMITATION_NOTICE,
    build_evidence_manifest,
    list_evidence_records,
    verify_chain_through,
)

router = APIRouter(prefix="/evidence", tags=["evidence"])


@router.get("")
def read_evidence_list() -> list[dict]:
    """List all security events with live SHA-256 hash-chain verification."""
    with get_connection() as connection:
        return list_evidence_records(connection)


@router.get("/manifest")
def read_evidence_manifest(
    incident_id: Annotated[int | None, Query(ge=1)] = None,
) -> dict:
    """Return a JSON evidence manifest with chain verification and digest."""
    with get_connection() as connection:
        manifest = build_evidence_manifest(connection, incident_id=incident_id)
        if incident_id is not None and not manifest:
            raise HTTPException(status_code=404, detail="Incident not found.")
        return manifest


@router.get("/verify/{event_id}", response_model=EvidenceVerification)
def verify_evidence_by_path(event_id: int) -> dict:
    """Verify hash-chain integrity through event_id."""
    with get_connection() as connection:
        exists = connection.execute(
            "SELECT 1 FROM security_events WHERE id = ?",
            (event_id,),
        ).fetchone()
        if exists is None:
            raise HTTPException(status_code=404, detail="Evidence event not found.")
        return verify_chain_through(connection, event_id)


@router.get("/{evidence_id}/verify", response_model=EvidenceVerification)
def verify_evidence(evidence_id: int) -> dict:
    """Backward-compatible verification route for event evidence."""
    with get_connection() as connection:
        exists = connection.execute(
            "SELECT 1 FROM security_events WHERE id = ?",
            (evidence_id,),
        ).fetchone()
        if exists is None:
            raise HTTPException(status_code=404, detail="Evidence event not found.")
        return verify_chain_through(connection, evidence_id)


@router.get("/{event_id}", response_model=EvidenceDetailRead)
def read_evidence_detail(event_id: int) -> dict:
    """Retrieve one evidence event together with its integrity verification."""
    with get_connection() as connection:
        row = connection.execute(
            "SELECT * FROM security_events WHERE id = ?",
            (event_id,),
        ).fetchone()
        if row is None:
            raise HTTPException(status_code=404, detail="Evidence event not found.")
        verification = verify_chain_through(connection, event_id)
        return {
            "event_id": event_id,
            "event": dict(row),
            "verification": verification,
            "limitation_notice": LIMITATION_NOTICE,
        }
