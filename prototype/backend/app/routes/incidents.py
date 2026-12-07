"""List rule-generated incidents and retrieve incident details."""

from fastapi import APIRouter, HTTPException, Query

from app.schemas import IncidentRead
from app.services.incidents import get_incident, list_incidents

router = APIRouter(prefix="/incidents", tags=["incidents"])


@router.get("", response_model=list[IncidentRead])
def read_incidents(
    limit: int = Query(default=100, ge=1, le=500),
    offset: int = Query(default=0, ge=0),
) -> list[dict]:
    return list_incidents(limit, offset)


@router.get("/{incident_id}", response_model=IncidentRead)
def read_incident(incident_id: int) -> dict:
    incident = get_incident(incident_id)
    if incident is None:
        raise HTTPException(status_code=404, detail="Incident not found.")
    return incident
