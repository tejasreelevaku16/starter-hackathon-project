"""Verify event evidence hashes and their preceding chain links."""

from fastapi import APIRouter, HTTPException

from app.database import get_connection
from app.schemas import EvidenceVerification
from app.services.evidence import verify_chain_through

router = APIRouter(prefix="/evidence", tags=["evidence"])


@router.get("/{evidence_id}/verify", response_model=EvidenceVerification)
def verify_evidence(evidence_id: int) -> dict:
    with get_connection() as connection:
        exists = connection.execute(
            "SELECT 1 FROM security_events WHERE id = ?",
            (evidence_id,),
        ).fetchone()
        if exists is None:
            raise HTTPException(status_code=404, detail="Evidence event not found.")
        return verify_chain_through(connection, evidence_id)
